from django.contrib.auth import get_user_model
from django.test import TestCase


class HealthEndpointTests(TestCase):
    def test_health_endpoint_returns_ok(self):
        response = self.client.get("/health/", HTTP_HOST="localhost")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})


class CustomUserTests(TestCase):
    def test_custom_user_can_be_created(self):
        user = get_user_model().objects.create_user(
            username="student", password="test-password"
        )

        self.assertEqual(user.username, "student")
