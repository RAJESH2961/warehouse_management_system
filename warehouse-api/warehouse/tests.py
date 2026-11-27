import os
import secrets
from unittest.mock import patch
from io import StringIO
from django.test import TestCase
from django.core.management import call_command
from django.db import IntegrityError, transaction
from rest_framework.test import APIClient
from accounts.models import User
from .models import Location, Pallet, Shuttle
from dashboard.models import OccupancyHistory


class WarehouseTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.password = secrets.token_urlsafe(32)
        self.replacement = secrets.token_urlsafe(32)
        self.admin = User.objects.create_user(username='admin-test', role='ADMIN', password=self.password)
        self.tech = User.objects.create_user(username='tech-test', role='TECHNICIAN', password=self.password)
        self.auditor = User.objects.create_user(username='audit-test', role='AUDITOR', password=self.password)
        for row in range(1, 6):
            for column in 'ABCDE':
                Location.objects.create(code=f'{column}{row}', row=row, column=column, is_transfer_point=(column == 'A' and row == 1))
        self.location = Location.objects.get(code='B1')
        self.payload = {'pallet_number': 'TEST-P1', 'barcode': 'TEST-B1', 'product_name': 'Synthetic widget', 'quantity': 4, 'location': self.location.pk}

    def test_authentication_and_map(self):
        self.assertEqual(self.client.get('/api/warehouse/map/').status_code, 401)
        response = self.client.post('/api/auth/login/', {'username': self.tech.username, 'password': self.password})
        self.assertEqual(response.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + response.data['access'])
        self.assertEqual(len(self.client.get('/api/warehouse/map/').data), 25)
        self.assertEqual(self.client.get('/api/auth/me/').data['role'], 'TECHNICIAN')
        self.tech.is_active = False
        self.tech.save()
        self.assertEqual(self.client.get('/api/warehouse/map/').status_code, 401)

    def test_stock_lifecycle_and_duplicates(self):
        self.client.force_authenticate(self.tech)
        self.assertEqual(self.client.post('/api/warehouse/load/', self.payload).status_code, 201)
        self.assertEqual(self.client.post('/api/warehouse/load/', self.payload).status_code, 400)
        self.assertEqual(Pallet.objects.filter(location__isnull=False).count(), 1)
        self.assertEqual(self.client.post('/api/warehouse/unload/', {'location': self.location.pk}).status_code, 200)
        self.assertIsNone(Pallet.objects.get().location)
        self.assertEqual(self.client.post('/api/warehouse/unload/', {'location': self.location.pk}).status_code, 400)
        self.assertEqual(self.client.post('/api/warehouse/load/', self.payload).status_code, 400)

    def test_load_validation(self):
        self.client.force_authenticate(self.tech)
        for change in ({'location': Location.objects.get(code='A1').pk}, {'quantity': 0}, {'quantity': -1}, {'quantity': 1.5}, {'location': 999}, {'location': None}, {'pallet_number': ''}, {'barcode': ''}, {'product_name': ''}):
            self.assertEqual(self.client.post('/api/warehouse/load/', self.payload | change, format='json').status_code, 400, change)
        self.assertEqual(Pallet.objects.count(), 0)

    def test_occupied_destination(self):
        self.client.force_authenticate(self.tech)
        self.client.post('/api/warehouse/load/', self.payload)
        response = self.client.post('/api/warehouse/load/', self.payload | {'pallet_number': 'other', 'barcode': 'other'})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Pallet.objects.count(), 1)

    def test_permissions(self):
        self.client.force_authenticate(self.auditor)
        for path in ('load', 'unload'):
            self.assertEqual(self.client.post(f'/api/warehouse/{path}/', self.payload).status_code, 403)
        self.assertEqual(self.client.get('/api/dashboard/').status_code, 200)
        self.assertEqual(self.client.get('/api/users/').status_code, 403)
        self.client.force_authenticate(self.tech)
        self.assertEqual(self.client.get('/api/dashboard/').status_code, 403)
        self.assertEqual(self.client.get('/api/dashboard/history/').status_code, 403)
        self.assertEqual(self.client.get('/api/users/').status_code, 403)
        self.assertEqual(self.client.get('/api/shuttle/').status_code, 200)

    def test_admin_safety_and_passwords(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.patch(f'/api/users/{self.admin.pk}/', {'is_active': False}, format='json').status_code, 400)
        self.assertEqual(self.client.patch(f'/api/users/{self.tech.pk}/', {'role': 'ADMIN'}, format='json').status_code, 400)
        response = self.client.post('/api/users/', {'username': 'new-user', 'role': 'AUDITOR', 'password': self.password}, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertNotIn('password', response.data)
        self.assertTrue(User.objects.get(username='new-user').check_password(self.password))
        self.assertEqual(self.client.post(f'/api/users/{self.tech.pk}/reset-password/', {'password': 'a'}).status_code, 400)
        self.assertEqual(self.client.post(f'/api/users/{self.tech.pk}/reset-password/', {'password': self.replacement}).status_code, 200)
        self.assertTrue(User.objects.get(pk=self.tech.pk).check_password(self.replacement))
        self.assertEqual(self.client.delete(f'/api/users/{self.admin.pk}/').status_code, 405)

    def test_database_constraints(self):
        for create in (lambda: Shuttle.objects.create(identifier='bad', battery_percentage=101), lambda: OccupancyHistory.objects.create(date='2026-01-01', occupied_count=12, free_count=13), lambda: Pallet.objects.create(**(self.payload | {'location': self.location, 'quantity': 0}))):
            with self.assertRaises(IntegrityError), transaction.atomic():
                create()

    def test_seed_idempotence_and_preservation(self):
        env = {f'EVAL_{role}_{key}': (f'demo-{role.lower()}' if key == 'USERNAME' else secrets.token_urlsafe(32)) for role in ('ADMIN', 'AUDITOR', 'TECHNICIAN') for key in ('USERNAME', 'PASSWORD')}
        with patch.dict(os.environ, env):
            call_command('seed_demo', stdout=StringIO())
            call_command('seed_demo', stdout=StringIO())
        self.assertEqual(Location.objects.count(), 25)
        self.assertEqual(OccupancyHistory.objects.count(), 7)
        self.assertEqual(User.objects.count(), 6)
        self.assertTrue(User.objects.filter(pk=self.admin.pk).exists())

    def test_dashboard_actual_stock(self):
        Pallet.objects.create(**(self.payload | {'location': self.location}))
        self.client.force_authenticate(self.auditor)
        data = self.client.get('/api/dashboard/').data
        self.assertEqual((data['occupied_count'], data['free_count'], data['capacity']), (1, 23, 24))

# Create your tests here.
