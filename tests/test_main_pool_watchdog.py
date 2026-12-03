"""A pool whose drive dropped off is seen on the bell, and the installer makes no folders on the boot drive in its place."""
import os
import tempfile
import unittest

import helpers

FSTAB_MAIN = "/mnt/disks/MAIN2:/mnt/disks/MAIN3 /mnt/storage fuse.mergerfs defaults,nofail,allow_other 0 0\n"


class MainPoolAlertTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.a = helpers.alerts()

    def setUp(self):
        fd, self.fstab = tempfile.mkstemp(prefix="fstab-")
        os.close(fd)
        self.addCleanup(os.remove, self.fstab)
        self.a.FSTAB = self.fstab
        self.mounted = set()
        self.keep = self.a.os.path.ismount
        self.a.os.path.ismount = lambda p: p in self.mounted
        self.addCleanup(setattr, self.a.os.path, "ismount", self.keep)

    def write(self, text):
        with open(self.fstab, "w", encoding="utf-8") as f:
            f.write(text)

    def test_no_pool_in_fstab_shows_nothing(self):
        self.write("UUID=1 / ext4 defaults 0 1\n")
        self.assertEqual(self.a.check_main_pool(), [])

    def test_a_pool_that_is_not_mounted_is_a_bad_item_that_names_the_drives_and_the_fix(self):
        self.write(FSTAB_MAIN)
        items = self.a.check_main_pool()
        self.assertEqual([i["id"] for i in items], ["pool:main-missing"])
        self.assertEqual(items[0]["level"], "bad")
        self.assertIn("MAIN2, MAIN3", items[0]["title"])
        self.assertIn("sudo drives remount", items[0]["detail"])

    def test_a_pool_that_is_mounted_with_one_drive_away_is_a_warning(self):
        self.write(FSTAB_MAIN)
        self.mounted = {"/mnt/storage", "/mnt/disks/MAIN2"}
        items = self.a.check_main_pool()
        self.assertEqual([i["id"] for i in items], ["pool:main-drive-missing"])
        self.assertEqual(items[0]["level"], "warn")
        self.assertIn("MAIN3", items[0]["title"])

    def test_a_pool_with_every_drive_mounted_shows_nothing(self):
        self.write(FSTAB_MAIN)
        self.mounted = {"/mnt/storage", "/mnt/disks/MAIN2", "/mnt/disks/MAIN3"}
        self.assertEqual(self.a.check_main_pool(), [])

    def test_branch_options_after_an_equals_sign_are_not_part_of_the_drive_path(self):
        self.write("/mnt/disks/MAIN2=RW,48015140K:/mnt/disks/MAIN3=RW,48015140K /mnt/storage fuse.mergerfs defaults,nofail 0 0\n")
        self.mounted = {"/mnt/storage", "/mnt/disks/MAIN2", "/mnt/disks/MAIN3"}
        self.assertEqual(self.a.main_pool_members(), ["/mnt/disks/MAIN2", "/mnt/disks/MAIN3"])
        self.assertEqual(self.a.check_main_pool(), [])
        self.mounted = {"/mnt/storage", "/mnt/disks/MAIN2"}
        items = self.a.check_main_pool()
        self.assertEqual([i["id"] for i in items], ["pool:main-drive-missing"])
        self.assertIn("MAIN3", items[0]["title"])
        self.assertNotIn("=RW", items[0]["title"])

    def test_the_check_is_part_of_the_run(self):
        self.assertIn(self.a.check_main_pool, self.a.CHECKS)


class NoFoldersOnTheBootDriveTests(unittest.TestCase):
    def setUp(self):
        self.s = helpers.installer()
        self.fstab = self.s.P("/etc/fstab")
        os.makedirs(os.path.dirname(self.fstab), exist_ok=True)
        self.s.Opt.dry = False
        self.s.Ctx.uid = self.s.Ctx.gid = os.getuid()

    def write(self, text):
        with open(self.fstab, "w", encoding="utf-8") as f:
            f.write(text)

    def test_a_pool_set_up_in_fstab_but_not_mounted_gets_no_folders_from_the_installer(self):
        self.write(FSTAB_MAIN)
        self.assertTrue(self.s.pool_away("/mnt/storage"))
        self.s.prepare_boot_storage()
        self.assertFalse(os.path.exists(self.s.P("/mnt/storage/immich")))

    def test_the_folder_step_stops_with_the_way_out_and_makes_nothing(self):
        self.write(FSTAB_MAIN)
        with self.assertRaises(self.s.Abort) as cm:
            self.s.Folders().run()
        self.assertIn("sudo drives remount", str(cm.exception))
        self.assertFalse(os.path.exists(self.s.P("/mnt/storage")))

    def test_without_a_pool_in_fstab_the_boot_drive_keeps_the_folders_as_before(self):
        self.write("UUID=1 / ext4 defaults 0 1\n")
        self.assertFalse(self.s.pool_away("/mnt/storage"))
        self.s.prepare_boot_storage()
        self.assertTrue(os.path.isdir(self.s.P("/mnt/storage/immich/upload")))

    def test_a_mounted_pool_is_not_away(self):
        self.write(FSTAB_MAIN)
        os.environ["HLS_MOUNTED"] = "1"
        self.addCleanup(os.environ.pop, "HLS_MOUNTED", None)
        self.assertFalse(self.s.pool_away("/mnt/storage"))


if __name__ == "__main__":
    unittest.main()


class AlertsRunAfterAnUpgradeTests(unittest.TestCase):
    def setUp(self):
        self.s = helpers.installer()
        self.s.Opt.dry = False
        self.s.FAKE = False
        self.calls = []
        self.s.run = lambda cmd, **kw: self.calls.append(cmd) or (0, "")
        self.addCleanup(setattr, self.s, "FAKE", True)

    def step(self, body):
        step = self.s.ScriptsInstalled()
        step._wanted = lambda: [("homelab-alerts", "/usr/local/sbin", body, True)]
        return step

    def test_the_bell_is_refreshed_once_when_the_alerts_script_was_replaced(self):
        dst = self.s.P("/usr/local/sbin/homelab-alerts")
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with open(dst, "w", encoding="utf-8") as f:
            f.write("old")
        self.step("new").run()
        self.assertEqual(self.calls, [[dst]])

    def test_nothing_runs_when_the_script_is_already_the_new_one(self):
        dst = self.s.P("/usr/local/sbin/homelab-alerts")
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with open(dst, "w", encoding="utf-8") as f:
            f.write("new")
        self.step("new").run()
        self.assertEqual(self.calls, [])

    def test_a_dry_run_runs_nothing(self):
        self.s.Opt.dry = True
        self.step("new").run()
        self.assertEqual(self.calls, [])

