#!/usr/bin/env python3
"""اختبارات تحديث EGX100: قراءة الصفحة، المصدر البديل، وقواعد الإضافة."""
import importlib.util
import os
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location(
    'update_egx100', os.path.join(HERE, 'egx-dashboard', 'update_egx100.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class UpdateEgx100Test(unittest.TestCase):
    def test_parse_official_rows(self):
        doc = """
        <table>
          <tr><th>Date</th><th>Value</th></tr>
          <tr><td>15/12/2026</td><td>21,843.50</td><td>22,000</td></tr>
          <tr><td>16/12/2026</td><td>21,580.37</td></tr>
          <tr><td>not a date</td><td>1</td></tr>
        </table>"""
        self.assertEqual(m.parse(doc), {'2026-12-15': 21843.5, '2026-12-16': 21580.37})

    def test_parse_mubasher(self):
        doc = '{"data":{"indices":[{"code":"EGX30","priceDate":"2026-12-16","value":49005.85},' \
              '{"code":"EGX100 EWI","priceDate":"2026-12-16","value":21580.37}]}}'
        self.assertEqual(m.parse_mubasher(doc), {'2026-12-16': 21580.37})

    def test_merge_adds_only_newer_sorted(self):
        old = [['2026-12-14', 21724.44], ['2026-12-15', 21843.5]]
        new = {'2026-12-16': 21580.37, '2026-12-15': 99999.0, '2026-12-14': 1.0}
        data, added, rejected = m.merge_new(old, new)
        self.assertIsNone(rejected)
        self.assertEqual(added, [('2026-12-16', 21580.37)])
        self.assertEqual(data, [('2026-12-14', 21724.44), ('2026-12-15', 21843.5),
                                ('2026-12-16', 21580.37)])

    def test_merge_rejects_move_over_25pct(self):
        old = [['2026-12-15', 100.0]]
        data, added, rejected = m.merge_new(old, {'2026-12-16': 126.0})
        self.assertEqual(data, old)
        self.assertEqual(added, [])
        self.assertIn('25%', rejected)

    def test_merge_accepts_25pct_boundary(self):
        old = [['2026-12-15', 100.0]]
        data, added, rejected = m.merge_new(old, {'2026-12-16': 125.0})
        self.assertIsNone(rejected)
        self.assertEqual(added, [('2026-12-16', 125.0)])

    def test_no_duplicates(self):
        old = [['2026-12-15', 100.0]]
        data, added, rejected = m.merge_new(old, {'2026-12-15': 100.0})
        self.assertIsNone(rejected)
        self.assertEqual(added, [])
        self.assertEqual(data, [tuple(x) for x in old])

    def test_fallback_used_when_official_empty(self):
        new, source = m.get_new(False, '', '{"data":{"indices":[{"code":"EGX100 EWI",'
                               '"priceDate":"2026-12-16","value":21580.37}]}}')
        self.assertEqual(source, 'mubasher')
        self.assertEqual(new, {'2026-12-16': 21580.37})


if __name__ == '__main__':
    unittest.main()
