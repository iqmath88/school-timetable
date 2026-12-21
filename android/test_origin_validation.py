import unittest
from verify_origin import validate_origin, matches

class OriginTests(unittest.TestCase):
    def test_origin(self):
        self.assertEqual(validate_origin("https://nippur.example"), "https://nippur.example")
        for bad in ["http://nippur.example", "https://iqmath88.github.io",
                    "https://nippur.example/path", "https://nippur.example?x=1",
                    "https://a@b.example", "https://nippur.example:443", "https://nippur.example/"]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                validate_origin(bad)

    def test_matching_identity(self):
        draft = [{"relation":["delegate_permission/common.handle_all_urls"], "target":{
            "namespace":"android_app","package_name":"io.github.iqmath88.nippur.twa.preview","sha256_cert_fingerprints":["AA"]}}]
        self.assertTrue(matches(draft, draft))
        self.assertFalse(matches([], draft))
        self.assertFalse(matches([{"relation": "delegate_permission/common.handle_all_urls", "target": draft[0]["target"]}], draft))
        self.assertFalse(matches([{"relation":draft[0]["relation"],"target":dict(draft[0]["target"],sha256_cert_fingerprints=["BB"])}], draft))
        self.assertFalse(matches([{"relation":draft[0]["relation"],"target":dict(draft[0]["target"],package_name="other")}], draft))
