"# MoneyMind AI — Test Credentials

## Demo User (pre-seeded with full demo data)
- Email: demo@test.com
- Password: test1234
- Status: onboarded=true, RUB currency, salary_day=5, salary=120000
- Demo data: 2 accounts (50k+5k), 18 transactions/30d, 2 loans (mortgage+consumer), 4 subscriptions (Netflix/Spotify/iCloud/YT), 2 goals, 1 debt, 23 categories

## Auth Endpoints
- POST /api/auth/register {email, password, name, currency} → {token, user}
- POST /api/auth/login {email, password} → {token, user}
- GET /api/auth/me (Bearer) → user object
- After register, also call POST /api/onboarding/complete to seed demo data
"