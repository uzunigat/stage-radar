import unittest
from backend.locations import locate


class Locations(unittest.TestCase):
    def test_group_variants(self):
        for label in ('Paris', 'Paris Office', 'London, Paris', 'France - Paris', 'Paris, FR'):
            job = locate(dict(city=label))
            self.assertEqual(job['cityName'], 'Paris')
            self.assertEqual(job['city'], label)
            self.assertAlmostEqual(job['point'][0], 48.86, places=1)

    def test_department_and_accents(self):
        self.assertEqual(locate(dict(city='Saint-Denis (11)'))['cityName'], 'Saint-Denis (11)')
        self.assertEqual(locate(dict(city='Saint-Denis'))['cityName'], 'Saint-Denis (93)')
        self.assertEqual(locate(dict(city='Saint-Etienne, France'))['cityName'], 'Saint-Étienne')

    def test_unknown(self):
        for label in ('', 'France', 'Saint-Denis (974)', 'Remote'):
            self.assertNotIn('point', locate(dict(city=label)))
