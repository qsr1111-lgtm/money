"from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import re
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Literal, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta, date
import bcrypt
import jwt as pyjwt

from emergentintegrations.llm.chat import LlmChat, UserMessage


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALG = \"HS256\"
JWT_EXP_DAYS = 30
EMERGENT_LLM_KEY = os.environ['EMERGENT_LLM_KEY']

app = FastAPI(title=\"MoneyMind AI\")
api_router = APIRouter(prefix=\"/api\")
security = HTTPBearer()

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ================= Helpers =================
def now_utc():
    return datetime.now(timezone.utc)

def new_id():
    return str(uuid.uuid4())

def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()

def verify_pw(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False

def make_token(user_id: str) -> str:
    payload = {\"sub\": user_id, \"exp\": now_utc() + timedelta(days=JWT_EXP_DAYS)}
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)

async def get_current_user(creds: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        payload = pyjwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALG])
        user_id = payload.get(\"sub\")
    except Exception:
        raise HTTPException(status_code=401, detail=\"Invalid token\")
    user = await db.users.find_one({\"id\": user_id}, {\"_id\": 0, \"password\": 0})
    if not user:
        raise HTTPException(status_code=401, detail=\"User not found\")
    return user


# ================= Models =================
class RegisterIn(BaseModel):
    email: EmailStr
    password: str
    name: str
    currency: str = \"RUB\"

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class OnboardingIn(BaseModel):
    currency: str
    initial_balance: float
    salary_day: int = 5
    salary_amount: float = 0
    account_type: str = \"personal\"  # personal/family/business
    financial_goal: str = \"control\"  # avoid_minus/close_loans/save/understand/family/all_in_one
    seed_demo: bool = True

class AccountIn(BaseModel):
    name: str
    type: str = \"cash\"  # cash/card/bank/savings
    balance: float = 0
    currency: str = \"RUB\"
    icon: str = \"wallet\"
    color: str = \"#00FFA3\"

class CategoryIn(BaseModel):
    name: str
    type: str = \"expense\"  # expense/income
    icon: str = \"tag\"
    color: str = \"#00FFA3\"
    monthly_limit: Optional[float] = None

class TransactionIn(BaseModel):
    account_id: str
    type: str  # income/expense/transfer
    amount: float
    category_id: Optional[str] = None
    date: Optional[str] = None  # ISO
    note: str = \"\"
    merchant: str = \"\"
    is_recurring: bool = False
    to_account_id: Optional[str] = None
    linked_loan_id: Optional[str] = None
    linked_goal_id: Optional[str] = None

class LoanIn(BaseModel):
    name: str
    type: str = \"loan\"  # loan/mortgage/installment/credit_card
    principal: float
    remaining_amount: float
    interest_rate: float = 0
    monthly_payment: float
    payment_day: int = 1
    end_date: Optional[str] = None

class DebtIn(BaseModel):
    direction: str  # i_owe / owed_to_me
    person_name: str
    amount: float
    remaining_amount: float
    due_date: Optional[str] = None
    note: str = \"\"

class SubscriptionIn(BaseModel):
    name: str
    amount: float
    billing_period: str = \"monthly\"  # monthly/yearly/weekly
    next_payment_date: str
    category_id: Optional[str] = None
    is_active: bool = True

class GoalIn(BaseModel):
    name: str
    target_amount: float
    current_amount: float = 0
    deadline: Optional[str] = None
    priority: int = 1
    icon: str = \"target\"
    color: str = \"#00E5FF\"

class BudgetIn(BaseModel):
    category_id: str
    period: str = \"monthly\"  # monthly/weekly/daily
    limit_amount: float

class AIChatIn(BaseModel):
    message: str
    session_id: Optional[str] = None

class SmartParseIn(BaseModel):
    text: str

class UpdateProfileIn(BaseModel):
    name: Optional[str] = None
    currency: Optional[str] = None


# ================= Default Categories =================
DEFAULT_CATEGORIES = [
    {\"name\": \"Продукты\", \"type\": \"expense\", \"icon\": \"cart\", \"color\": \"#10B981\"},
    {\"name\": \"Кафе и рестораны\", \"type\": \"expense\", \"icon\": \"fast-food\", \"color\": \"#F59E0B\"},
    {\"name\": \"Транспорт\", \"type\": \"expense\", \"icon\": \"bus\", \"color\": \"#3B82F6\"},
    {\"name\": \"Авто\", \"type\": \"expense\", \"icon\": \"car\", \"color\": \"#6366F1\"},
    {\"name\": \"Дом\", \"type\": \"expense\", \"icon\": \"home\", \"color\": \"#8B5CF6\"},
    {\"name\": \"Аренда\", \"type\": \"expense\", \"icon\": \"key\", \"color\": \"#EC4899\"},
    {\"name\": \"Ипотека\", \"type\": \"expense\", \"icon\": \"business\", \"color\": \"#EF4444\"},
    {\"name\": \"Кредиты\", \"type\": \"expense\", \"icon\": \"card\", \"color\": \"#F43F5E\"},
    {\"name\": \"Связь\", \"type\": \"expense\", \"icon\": \"call\", \"color\": \"#06B6D4\"},
    {\"name\": \"Подписки\", \"type\": \"expense\", \"icon\": \"repeat\", \"color\": \"#A855F7\"},
    {\"name\": \"Здоровье\", \"type\": \"expense\", \"icon\": \"medical\", \"color\": \"#22C55E\"},
    {\"name\": \"Одежда\", \"type\": \"expense\", \"icon\": \"shirt\", \"color\": \"#F472B6\"},
    {\"name\": \"Дети\", \"type\": \"expense\", \"icon\": \"happy\", \"color\": \"#FB923C\"},
    {\"name\": \"Развлечения\", \"type\": \"expense\", \"icon\": \"game-controller\", \"color\": \"#FBBF24\"},
    {\"name\": \"Путешествия\", \"type\": \"expense\", \"icon\": \"airplane\", \"color\": \"#0EA5E9\"},
    {\"name\": \"Бизнес\", \"type\": \"expense\", \"icon\": \"briefcase\", \"color\": \"#475569\"},
    {\"name\": \"Налоги\", \"type\": \"expense\", \"icon\": \"document-text\", \"color\": \"#9CA3AF\"},
    {\"name\": \"Подарки\", \"type\": \"expense\", \"icon\": \"gift\", \"color\": \"#D946EF\"},
    {\"name\": \"Другое\", \"type\": \"expense\", \"icon\": \"ellipsis-horizontal\", \"color\": \"#6B7280\"},
    {\"name\": \"Зарплата\", \"type\": \"income\", \"icon\": \"cash\", \"color\": \"#00FFA3\"},
    {\"name\": \"Фриланс\", \"type\": \"income\", \"icon\": \"laptop\", \"color\": \"#00E5FF\"},
    {\"name\": \"Подарок\", \"type\": \"income\", \"icon\": \"gift\", \"color\": \"#FBBF24\"},
    {\"name\": \"Другое\", \"type\": \"income\", \"icon\": \"trending-up\", \"color\": \"#10B981\"},
]

# Keywords for smart text parsing -> category mapping
KEYWORD_MAP = {
    \"кофе\": \"Кафе и рестораны\", \"капучино\": \"Кафе и рестораны\", \"латте\": \"Кафе и рестораны\",
    \"ресторан\": \"Кафе и рестораны\", \"бар\": \"Кафе и рестораны\", \"обед\": \"Кафе и рестораны\",
    \"ужин\": \"Кафе и рестораны\", \"завтрак\": \"Кафе и рестораны\", \"пицца\": \"Кафе и рестораны\",
    \"продукт\": \"Продукты\", \"магазин\": \"Продукты\", \"ашан\": \"Продукты\", \"пятерочка\": \"Продукты\",
    \"магнит\": \"Продукты\", \"лента\": \"Продукты\", \"перекресток\": \"Продукты\", \"вкусвилл\": \"Продукты\",
    \"такси\": \"Транспорт\", \"метро\": \"Транспорт\", \"автобус\": \"Транспорт\", \"uber\": \"Транспорт\",
    \"яндекс\": \"Транспорт\", \"бензин\": \"Авто\", \"заправка\": \"Авто\", \"парковка\": \"Авто\",
    \"аренда\": \"Аренда\", \"ипотека\": \"Ипотека\", \"квартира\": \"Аренда\",
    \"кредит\": \"Кредиты\", \"связь\": \"Связь\", \"мобильный\": \"Связь\", \"интернет\": \"Связь\",
    \"netflix\": \"Подписки\", \"spotify\": \"Подписки\", \"подписка\": \"Подписки\", \"ютуб\": \"Подписки\",
    \"аптека\": \"Здоровье\", \"врач\": \"Здоровье\", \"доктор\": \"Здоровье\", \"лекарств\": \"Здоровье\",
    \"одежда\": \"Одежда\", \"обувь\": \"Одежда\",
    \"ребен\": \"Дети\", \"школ\": \"Дети\", \"сад\": \"Дети\",
    \"кино\": \"Развлечения\", \"игр\": \"Развлечения\", \"концерт\": \"Развлечения\",
    \"отпуск\": \"Путешествия\", \"отель\": \"Путешествия\", \"билет\": \"Путешествия\",
    \"налог\": \"Налоги\", \"подарок\": \"Подарки\",
    \"зарплат\": \"Зарплата\", \"аванс\": \"Зарплата\", \"фриланс\": \"Фриланс\", \"клиент\": \"Фриланс\",
}


# ================= Auth =================
@api_router.post(\"/auth/register\")
async def register(data: RegisterIn):
    existing = await db.users.find_one({\"email\": data.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail=\"Email already registered\")
    user_id = new_id()
    user = {
        \"id\": user_id,
        \"email\": data.email.lower(),
        \"password\": hash_pw(data.password),
        \"name\": data.name,
        \"currency\": data.currency,
        \"salary_day\": 5,
        \"onboarded\": False,
        \"created_at\": now_utc().isoformat(),
    }
    await db.users.insert_one(user)
    # Seed default categories
    cats = [{**c, \"id\": new_id(), \"user_id\": user_id, \"created_at\": now_utc().isoformat()} for c in DEFAULT_CATEGORIES]
    await db.categories.insert_many(cats)
    token = make_token(user_id)
    user.pop(\"password\")
    user.pop(\"_id\", None)
    return {\"token\": token, \"user\": user}


@api_router.post(\"/auth/login\")
async def login(data: LoginIn):
    user = await db.users.find_one({\"email\": data.email.lower()})
    if not user or not verify_pw(data.password, user.get(\"password\", \"\")):
        raise HTTPException(status_code=401, detail=\"Invalid credentials\")
    token = make_token(user[\"id\"])
    user.pop(\"password\", None)
    user.pop(\"_id\", None)
    return {\"token\": token, \"user\": user}


@api_router.get(\"/auth/me\")
async def get_me(current=Depends(get_current_user)):
    return current


@api_router.patch(\"/auth/me\")
async def update_me(data: UpdateProfileIn, current=Depends(get_current_user)):
    upd = {k: v for k, v in data.dict().items() if v is not None}
    if upd:
        await db.users.update_one({\"id\": current[\"id\"]}, {\"$set\": upd})
    user = await db.users.find_one({\"id\": current[\"id\"]}, {\"_id\": 0, \"password\": 0})
    return user


# ================= Onboarding & Demo Seed =================
@api_router.post(\"/onboarding/complete\")
async def complete_onboarding(data: OnboardingIn, current=Depends(get_current_user)):
    uid = current[\"id\"]
    # Update user profile
    await db.users.update_one({\"id\": uid}, {\"$set\": {
        \"currency\": data.currency,
        \"salary_day\": data.salary_day,
        \"salary_amount\": data.salary_amount,
        \"account_type\": data.account_type,
        \"financial_goal\": data.financial_goal,
        \"onboarded\": True,
    }})
    # Create main account
    main_acc = {
        \"id\": new_id(), \"user_id\": uid, \"name\": \"Основной счёт\",
        \"type\": \"card\", \"balance\": data.initial_balance, \"currency\": data.currency,
        \"icon\": \"card\", \"color\": \"#00FFA3\", \"is_archived\": False,
        \"created_at\": now_utc().isoformat(),
    }
    await db.accounts.insert_one(main_acc)
    if data.seed_demo:
        await seed_demo_data(uid, data.currency, data.salary_day, data.salary_amount or 120000, main_acc[\"id\"])
    return {\"ok\": True}


async def seed_demo_data(uid: str, currency: str, salary_day: int, salary_amount: float, main_acc_id: str):
    # Cash account
    cash_acc = {
        \"id\": new_id(), \"user_id\": uid, \"name\": \"Наличные\",
        \"type\": \"cash\", \"balance\": 5000, \"currency\": currency,
        \"icon\": \"cash\", \"color\": \"#FBBF24\", \"is_archived\": False,
        \"created_at\": now_utc().isoformat(),
    }
    await db.accounts.insert_one(cash_acc)

    # Get categories
    cats = await db.categories.find({\"user_id\": uid}, {\"_id\": 0}).to_list(100)
    cat_by_name = {c[\"name\"]: c for c in cats}

    today = now_utc()
    # Demo transactions over last 30 days
    demo_tx = [
        (\"expense\", 350, \"Продукты\", \"Пятёрочка\", 1),
        (\"expense\", 250, \"Кафе и рестораны\", \"Кофе на работу\", 1),
        (\"expense\", 780, \"Транспорт\", \"Такси\", 2),
        (\"expense\", 1200, \"Продукты\", \"Магнит\", 3),
        (\"expense\", 450, \"Кафе и рестораны\", \"Обед\", 4),
        (\"income\", salary_amount, \"Зарплата\", \"Зарплата за месяц\", 7),
        (\"expense\", 2300, \"Продукты\", \"Лента\", 8),
        (\"expense\", 600, \"Развлечения\", \"Кино\", 9),
        (\"expense\", 350, \"Кафе и рестораны\", \"Капучино\", 10),
        (\"expense\", 1800, \"Здоровье\", \"Аптека\", 12),
        (\"expense\", 4500, \"Одежда\", \"Кроссовки\", 14),
        (\"expense\", 350, \"Кафе и рестораны\", \"Латте\", 15),
        (\"expense\", 1500, \"Продукты\", \"ВкусВилл\", 16),
        (\"expense\", 950, \"Транспорт\", \"Такси домой\", 18),
        (\"expense\", 320, \"Связь\", \"Мобильный\", 20),
        (\"expense\", 250, \"Кафе и рестораны\", \"Кофе\", 21),
        (\"expense\", 2100, \"Продукты\", \"Перекрёсток\", 23),
        (\"expense\", 1200, \"Развлечения\", \"Концерт\", 25),
    ]
    txs = []
    for ttype, amount, cat_name, note, days_ago in demo_tx:
        cat = cat_by_name.get(cat_name)
        if not cat:
            continue
        tx_date = today - timedelta(days=days_ago)
        txs.append({
            \"id\": new_id(), \"user_id\": uid,
            \"account_id\": main_acc_id if ttype == \"expense\" else main_acc_id,
            \"type\": ttype, \"amount\": amount,
            \"category_id\": cat[\"id\"],
            \"date\": tx_date.isoformat(), \"note\": note, \"merchant\": \"\",
            \"is_recurring\": False,
            \"created_at\": now_utc().isoformat(),
        })
    if txs:
        await db.transactions.insert_many(txs)

    # Demo loan
    loan = {
        \"id\": new_id(), \"user_id\": uid, \"name\": \"Ипотека\",
        \"type\": \"mortgage\", \"principal\": 3500000, \"remaining_amount\": 2800000,
        \"interest_rate\": 11.5, \"monthly_payment\": 43000, \"payment_day\": 15,
        \"end_date\": (today + timedelta(days=365*8)).isoformat(),
        \"created_at\": now_utc().isoformat(),
    }
    loan2 = {
        \"id\": new_id(), \"user_id\": uid, \"name\": \"Потребительский кредит\",
        \"type\": \"loan\", \"principal\": 200000, \"remaining_amount\": 85000,
        \"interest_rate\": 17.5, \"monthly_payment\": 8500, \"payment_day\": 22,
        \"end_date\": (today + timedelta(days=300)).isoformat(),
        \"created_at\": now_utc().isoformat(),
    }
    await db.loans.insert_many([loan, loan2])

    # Demo subscriptions
    subs = [
        {\"id\": new_id(), \"user_id\": uid, \"name\": \"Netflix\", \"amount\": 799, \"billing_period\": \"monthly\",
         \"next_payment_date\": (today + timedelta(days=5)).isoformat(),
         \"category_id\": cat_by_name.get(\"Подписки\", {}).get(\"id\"), \"is_active\": True,
         \"created_at\": now_utc().isoformat()},
        {\"id\": new_id(), \"user_id\": uid, \"name\": \"Spotify\", \"amount\": 299, \"billing_period\": \"monthly\",
         \"next_payment_date\": (today + timedelta(days=12)).isoformat(),
         \"category_id\": cat_by_name.get(\"Подписки\", {}).get(\"id\"), \"is_active\": True,
         \"created_at\": now_utc().isoformat()},
        {\"id\": new_id(), \"user_id\": uid, \"name\": \"iCloud\", \"amount\": 149, \"billing_period\": \"monthly\",
         \"next_payment_date\": (today + timedelta(days=3)).isoformat(),
         \"category_id\": cat_by_name.get(\"Подписки\", {}).get(\"id\"), \"is_active\": True,
         \"created_at\": now_utc().isoformat()},
        {\"id\": new_id(), \"user_id\": uid, \"name\": \"YouTube Premium\", \"amount\": 399, \"billing_period\": \"monthly\",
         \"next_payment_date\": (today + timedelta(days=18)).isoformat(),
         \"category_id\": cat_by_name.get(\"Подписки\", {}).get(\"id\"), \"is_active\": True,
         \"created_at\": now_utc().isoformat()},
    ]
    await db.subscriptions.insert_many(subs)

    # Demo goals
    goals = [
        {\"id\": new_id(), \"user_id\": uid, \"name\": \"Подушка безопасности\", \"target_amount\": 300000,
         \"current_amount\": 75000, \"deadline\": (today + timedelta(days=365)).isoformat(),
         \"priority\": 1, \"icon\": \"shield\", \"color\": \"#00FFA3\",
         \"created_at\": now_utc().isoformat()},
        {\"id\": new_id(), \"user_id\": uid, \"name\": \"Отпуск\", \"target_amount\": 150000,
         \"current_amount\": 32000, \"deadline\": (today + timedelta(days=180)).isoformat(),
         \"priority\": 2, \"icon\": \"airplane\", \"color\": \"#00E5FF\",
         \"created_at\": now_utc().isoformat()},
    ]
    await db.goals.insert_many(goals)

    # Demo debts
    debts = [
        {\"id\": new_id(), \"user_id\": uid, \"direction\": \"owed_to_me\", \"person_name\": \"Алексей\",
         \"amount\": 15000, \"remaining_amount\": 15000,
         \"due_date\": (today + timedelta(days=20)).isoformat(),
         \"status\": \"active\", \"note\": \"Долг за поездку\",
         \"created_at\": now_utc().isoformat()},
    ]
    await db.debts.insert_many(debts)


# ================= Categories =================
@api_router.get(\"/categories\")
async def list_categories(current=Depends(get_current_user)):
    items = await db.categories.find({\"user_id\": current[\"id\"]}, {\"_id\": 0}).to_list(500)
    return items

@api_router.post(\"/categories\")
async def create_category(data: CategoryIn, current=Depends(get_current_user)):
    obj = {\"id\": new_id(), \"user_id\": current[\"id\"], **data.dict(), \"created_at\": now_utc().isoformat()}
    await db.categories.insert_one(obj.copy())
    obj.pop(\"_id\", None)
    return obj

@api_router.patch(\"/categories/{cid}\")
async def update_category(cid: str, data: CategoryIn, current=Depends(get_current_user)):
    await db.categories.update_one({\"id\": cid, \"user_id\": current[\"id\"]}, {\"$set\": data.dict()})
    item = await db.categories.find_one({\"id\": cid}, {\"_id\": 0})
    return item

@api_router.delete(\"/categories/{cid}\")
async def delete_category(cid: str, current=Depends(get_current_user)):
    await db.categories.delete_one({\"id\": cid, \"user_id\": current[\"id\"]})
    return {\"ok\": True}


# ================= Accounts =================
@api_router.get(\"/accounts\")
async def list_accounts(current=Depends(get_current_user)):
    items = await db.accounts.find({\"user_id\": current[\"id\"], \"is_archived\": {\"$ne\": True}}, {\"_id\": 0}).to_list(100)
    return items

@api_router.post(\"/accounts\")
async def create_account(data: AccountIn, current=Depends(get_current_user)):
    obj = {\"id\": new_id(), \"user_id\": current[\"id\"], **data.dict(), \"is_archived\": False, \"created_at\": now_utc().isoformat()}
    await db.accounts.insert_one(obj.copy())
    obj.pop(\"_id\", None)
    return obj

@api_router.patch(\"/accounts/{aid}\")
async def update_account(aid: str, data: AccountIn, current=Depends(get_current_user)):
    await db.accounts.update_one({\"id\": aid, \"user_id\": current[\"id\"]}, {\"$set\": data.dict()})
    return await db.accounts.find_one({\"id\": aid}, {\"_id\": 0})

@api_router.delete(\"/accounts/{aid}\")
async def delete_account(aid: str, current=Depends(get_current_user)):
    await db.accounts.update_one({\"id\": aid, \"user_id\": current[\"id\"]}, {\"$set\": {\"is_archived\": True}})
    return {\"ok\": True}


# ================= Transactions =================
@api_router.get(\"/transactions\")
async def list_transactions(limit: int = 200, current=Depends(get_current_user)):
    items = await db.transactions.find({\"user_id\": current[\"id\"]}, {\"_id\": 0}).sort(\"date\", -1).to_list(limit)
    return items

@api_router.post(\"/transactions\")
async def create_transaction(data: TransactionIn, current=Depends(get_current_user)):
    dt = data.date or now_utc().isoformat()
    obj = {
        \"id\": new_id(), \"user_id\": current[\"id\"],
        **data.dict(),
        \"date\": dt,
        \"created_at\": now_utc().isoformat(),
    }
    await db.transactions.insert_one(obj.copy())
    # Update account balances
    acc = await db.accounts.find_one({\"id\": data.account_id, \"user_id\": current[\"id\"]})
    if acc:
        if data.type == \"income\":
            new_bal = acc[\"balance\"] + data.amount
            await db.accounts.update_one({\"id\": acc[\"id\"]}, {\"$set\": {\"balance\": new_bal}})
        elif data.type == \"expense\":
            new_bal = acc[\"balance\"] - data.amount
            await db.accounts.update_one({\"id\": acc[\"id\"]}, {\"$set\": {\"balance\": new_bal}})
        elif data.type == \"transfer\" and data.to_account_id:
            await db.accounts.update_one({\"id\": acc[\"id\"]}, {\"$inc\": {\"balance\": -data.amount}})
            await db.accounts.update_one({\"id\": data.to_account_id, \"user_id\": current[\"id\"]}, {\"$inc\": {\"balance\": data.amount}})
    obj.pop(\"_id\", None)
    return obj

@api_router.delete(\"/transactions/{tid}\")
async def delete_transaction(tid: str, current=Depends(get_current_user)):
    tx = await db.transactions.find_one({\"id\": tid, \"user_id\": current[\"id\"]})
    if not tx:
        raise HTTPException(404, \"Not found\")
    # reverse balance
    acc = await db.accounts.find_one({\"id\": tx[\"account_id\"], \"user_id\": current[\"id\"]})
    if acc:
        if tx[\"type\"] == \"income\":
            await db.accounts.update_one({\"id\": acc[\"id\"]}, {\"$inc\": {\"balance\": -tx[\"amount\"]}})
        elif tx[\"type\"] == \"expense\":
            await db.accounts.update_one({\"id\": acc[\"id\"]}, {\"$inc\": {\"balance\": tx[\"amount\"]}})
        elif tx[\"type\"] == \"transfer\" and tx.get(\"to_account_id\"):
            await db.accounts.update_one({\"id\": acc[\"id\"]}, {\"$inc\": {\"balance\": tx[\"amount\"]}})
            await db.accounts.update_one({\"id\": tx[\"to_account_id\"]}, {\"$inc\": {\"balance\": -tx[\"amount\"]}})
    await db.transactions.delete_one({\"id\": tid, \"user_id\": current[\"id\"]})
    return {\"ok\": True}


@api_router.post(\"/transactions/smart-parse\")
async def smart_parse(data: SmartParseIn, current=Depends(get_current_user)):
    \"\"\"Parses 'Кофе 250' style input into amount + category + type.\"\"\"
    text = data.text.strip().lower()
    # amount
    m = re.search(r\"(\d+(?:[.,]\d+)?)\", text)
    amount = float(m.group(1).replace(\",\", \".\")) if m else 0
    # category by keyword
    cat_name = None
    for kw, cn in KEYWORD_MAP.items():
        if kw in text:
            cat_name = cn
            break
    # type — if income keyword detected
    income_kw = [\"зарплат\", \"аванс\", \"фриланс\", \"клиент\", \"доход\", \"получил\"]
    ttype = \"income\" if any(k in text for k in income_kw) else \"expense\"
    if ttype == \"income\" and not cat_name:
        cat_name = \"Зарплата\" if any(k in text for k in [\"зарплат\", \"аванс\"]) else \"Другое\"
    if not cat_name:
        cat_name = \"Другое\"
    # find category id
    cat = await db.categories.find_one({\"user_id\": current[\"id\"], \"name\": cat_name, \"type\": ttype}, {\"_id\": 0})
    if not cat:
        cat = await db.categories.find_one({\"user_id\": current[\"id\"], \"type\": ttype}, {\"_id\": 0})
    note_text = data.text.strip()
    return {\"amount\": amount, \"type\": ttype, \"category_id\": cat[\"id\"] if cat else None,
            \"category_name\": cat[\"name\"] if cat else cat_name, \"note\": note_text}


# ================= Loans =================
@api_router.get(\"/loans\")
async def list_loans(current=Depends(get_current_user)):
    return await db.loans.find({\"user_id\": current[\"id\"]}, {\"_id\": 0}).to_list(100)

@api_router.post(\"/loans\")
async def create_loan(data: LoanIn, current=Depends(get_current_user)):
    obj = {\"id\": new_id(), \"user_id\": current[\"id\"], **data.dict(), \"created_at\": now_utc().isoformat()}
    await db.loans.insert_one(obj.copy())
    obj.pop(\"_id\", None)
    return obj

@api_router.patch(\"/loans/{lid}\")
async def update_loan(lid: str, data: LoanIn, current=Depends(get_current_user)):
    await db.loans.update_one({\"id\": lid, \"user_id\": current[\"id\"]}, {\"$set\": data.dict()})
    return await db.loans.find_one({\"id\": lid}, {\"_id\": 0})

@api_router.delete(\"/loans/{lid}\")
async def delete_loan(lid: str, current=Depends(get_current_user)):
    await db.loans.delete_one({\"id\": lid, \"user_id\": current[\"id\"]})
    return {\"ok\": True}


# ================= Debts =================
@api_router.get(\"/debts\")
async def list_debts(current=Depends(get_current_user)):
    return await db.debts.find({\"user_id\": current[\"id\"]}, {\"_id\": 0}).to_list(200)

@api_router.post(\"/debts\")
async def create_debt(data: DebtIn, current=Depends(get_current_user)):
    obj = {\"id\": new_id(), \"user_id\": current[\"id\"], **data.dict(), \"status\": \"active\",
           \"created_at\": now_utc().isoformat()}
    await db.debts.insert_one(obj.copy())
    obj.pop(\"_id\", None)
    return obj

@api_router.patch(\"/debts/{did}\")
async def update_debt(did: str, data: DebtIn, current=Depends(get_current_user)):
    await db.debts.update_one({\"id\": did, \"user_id\": current[\"id\"]}, {\"$set\": data.dict()})
    return await db.debts.find_one({\"id\": did}, {\"_id\": 0})

@api_router.delete(\"/debts/{did}\")
async def delete_debt(did: str, current=Depends(get_current_user)):
    await db.debts.delete_one({\"id\": did, \"user_id\": current[\"id\"]})
    return {\"ok\": True}


# ================= Subscriptions =================
@api_router.get(\"/subscriptions\")
async def list_subs(current=Depends(get_current_user)):
    return await db.subscriptions.find({\"user_id\": current[\"id\"]}, {\"_id\": 0}).to_list(200)

@api_router.post(\"/subscriptions\")
async def create_sub(data: SubscriptionIn, current=Depends(get_current_user)):
    obj = {\"id\": new_id(), \"user_id\": current[\"id\"], **data.dict(), \"created_at\": now_utc().isoformat()}
    await db.subscriptions.insert_one(obj.copy())
    obj.pop(\"_id\", None)
    return obj

@api_router.patch(\"/subscriptions/{sid}\")
async def update_sub(sid: str, data: SubscriptionIn, current=Depends(get_current_user)):
    await db.subscriptions.update_one({\"id\": sid, \"user_id\": current[\"id\"]}, {\"$set\": data.dict()})
    return await db.subscriptions.find_one({\"id\": sid}, {\"_id\": 0})

@api_router.delete(\"/subscriptions/{sid}\")
async def delete_sub(sid: str, current=Depends(get_current_user)):
    await db.subscriptions.delete_one({\"id\": sid, \"user_id\": current[\"id\"]})
    return {\"ok\": True}


# ================= Goals =================
@api_router.get(\"/goals\")
async def list_goals(current=Depends(get_current_user)):
    return await db.goals.find({\"user_id\": current[\"id\"]}, {\"_id\": 0}).to_list(100)

@api_router.post(\"/goals\")
async def create_goal(data: GoalIn, current=Depends(get_current_user)):
    obj = {\"id\": new_id(), \"user_id\": current[\"id\"], **data.dict(), \"created_at\": now_utc().isoformat()}
    await db.goals.insert_one(obj.copy())
    obj.pop(\"_id\", None)
    return obj

@api_router.patch(\"/goals/{gid}\")
async def update_goal(gid: str, data: GoalIn, current=Depends(get_current_user)):
    await db.goals.update_one({\"id\": gid, \"user_id\": current[\"id\"]}, {\"$set\": data.dict()})
    return await db.goals.find_one({\"id\": gid}, {\"_id\": 0})

@api_router.delete(\"/goals/{gid}\")
async def delete_goal(gid: str, current=Depends(get_current_user)):
    await db.goals.delete_one({\"id\": gid, \"user_id\": current[\"id\"]})
    return {\"ok\": True}


# ================= Budgets =================
@api_router.get(\"/budgets\")
async def list_budgets(current=Depends(get_current_user)):
    return await db.budgets.find({\"user_id\": current[\"id\"]}, {\"_id\": 0}).to_list(200)

@api_router.post(\"/budgets\")
async def create_budget(data: BudgetIn, current=Depends(get_current_user)):
    obj = {\"id\": new_id(), \"user_id\": current[\"id\"], **data.dict(), \"created_at\": now_utc().isoformat()}
    await db.budgets.insert_one(obj.copy())
    obj.pop(\"_id\", None)
    return obj

@api_router.delete(\"/budgets/{bid}\")
async def delete_budget(bid: str, current=Depends(get_current_user)):
    await db.budgets.delete_one({\"id\": bid, \"user_id\": current[\"id\"]})
    return {\"ok\": True}


# ================= Analytics / Dashboard =================
async def compute_financial_summary(uid: str, user: dict) -> dict:
    accounts = await db.accounts.find({\"user_id\": uid, \"is_archived\": {\"$ne\": True}}, {\"_id\": 0}).to_list(100)
    total_balance = sum(a[\"balance\"] for a in accounts)

    loans = await db.loans.find({\"user_id\": uid}, {\"_id\": 0}).to_list(100)
    subs = await db.subscriptions.find({\"user_id\": uid, \"is_active\": True}, {\"_id\": 0}).to_list(200)

    today = now_utc()
    # Days until salary
    salary_day = user.get(\"salary_day\", 5)
    next_salary = today.replace(day=1) + timedelta(days=salary_day - 1)
    if next_salary <= today:
        # next month
        if today.month == 12:
            next_salary = next_salary.replace(year=today.year + 1, month=1)
        else:
            next_salary = next_salary.replace(month=today.month + 1)
    days_until_salary = max(1, (next_salary.date() - today.date()).days)

    # Upcoming obligations until salary
    monthly_loans = sum(l[\"monthly_payment\"] for l in loans)
    # Subscriptions hitting before next salary
    upcoming_subs = 0
    for s in subs:
        try:
            d = datetime.fromisoformat(s[\"next_payment_date\"].replace(\"Z\", \"+00:00\"))
            if d.date() <= next_salary.date():
                upcoming_subs += s[\"amount\"]
        except Exception:
            pass

    # Compute last 30 days avg daily expenses
    month_ago = (today - timedelta(days=30)).isoformat()
    pipeline = [
        {\"$match\": {\"user_id\": uid, \"type\": \"expense\", \"date\": {\"$gte\": month_ago}}},
        {\"$group\": {\"_id\": None, \"total\": {\"$sum\": \"$amount\"}, \"count\": {\"$sum\": 1}}}
    ]
    agg = await db.transactions.aggregate(pipeline).to_list(1)
    month_expense = agg[0][\"total\"] if agg else 0
    avg_daily = month_expense / 30 if month_expense else 0

    # Mandatory remaining until salary
    # Pro-rate monthly loans based on remaining days
    mandatory_remaining = monthly_loans * (days_until_salary / 30) + upcoming_subs

    free_money = total_balance - mandatory_remaining
    daily_safe_limit = max(0, free_money / days_until_salary) if days_until_salary > 0 else 0
    # forecast remaining at salary
    forecast_balance = total_balance - mandatory_remaining - (avg_daily * days_until_salary)

    # Financial status
    if forecast_balance >= total_balance * 0.3:
        status_v = \"calm\"
    elif forecast_balance >= 0:
        status_v = \"careful\"
    elif forecast_balance >= -total_balance * 0.1:
        status_v = \"risk\"
    else:
        status_v = \"critical\"

    return {
        \"total_balance\": round(total_balance, 2),
        \"free_money\": round(free_money, 2),
        \"daily_safe_limit\": round(daily_safe_limit, 2),
        \"days_until_salary\": days_until_salary,
        \"forecast_balance\": round(forecast_balance, 2),
        \"mandatory_remaining\": round(mandatory_remaining, 2),
        \"avg_daily_expense\": round(avg_daily, 2),
        \"monthly_loans\": round(monthly_loans, 2),
        \"monthly_subs\": round(sum(s[\"amount\"] for s in subs), 2),
        \"status\": status_v,
        \"currency\": user.get(\"currency\", \"RUB\"),
        \"next_salary_date\": next_salary.date().isoformat(),
    }


@api_router.get(\"/dashboard\")
async def dashboard(current=Depends(get_current_user)):
    summary = await compute_financial_summary(current[\"id\"], current)

    # Recent transactions
    recent = await db.transactions.find({\"user_id\": current[\"id\"]}, {\"_id\": 0}).sort(\"date\", -1).to_list(5)

    # Upcoming payments (loans + subscriptions within 14 days)
    today = now_utc()
    horizon = today + timedelta(days=14)
    loans = await db.loans.find({\"user_id\": current[\"id\"]}, {\"_id\": 0}).to_list(100)
    subs = await db.subscriptions.find({\"user_id\": current[\"id\"], \"is_active\": True}, {\"_id\": 0}).to_list(200)
    upcoming = []
    for l in loans:
        pay_day = l.get(\"payment_day\", 1)
        d = today.replace(day=min(pay_day, 28))
        if d < today:
            d = (d.replace(day=1) + timedelta(days=32)).replace(day=min(pay_day, 28))
        if d <= horizon:
            upcoming.append({\"type\": \"loan\", \"name\": l[\"name\"], \"amount\": l[\"monthly_payment\"],
                             \"date\": d.date().isoformat(), \"icon\": \"card\"})
    for s in subs:
        try:
            d = datetime.fromisoformat(s[\"next_payment_date\"].replace(\"Z\", \"+00:00\"))
            if d <= horizon:
                upcoming.append({\"type\": \"subscription\", \"name\": s[\"name\"], \"amount\": s[\"amount\"],
                                 \"date\": d.date().isoformat(), \"icon\": \"repeat\"})
        except Exception:
            pass
    upcoming.sort(key=lambda x: x[\"date\"])

    # Top categories last 30 days
    month_ago = (today - timedelta(days=30)).isoformat()
    pipeline = [
        {\"$match\": {\"user_id\": current[\"id\"], \"type\": \"expense\", \"date\": {\"$gte\": month_ago}}},
        {\"$group\": {\"_id\": \"$category_id\", \"total\": {\"$sum\": \"$amount\"}, \"count\": {\"$sum\": 1}}},
        {\"$sort\": {\"total\": -1}},
        {\"$limit\": 5}
    ]
    top_cat_agg = await db.transactions.aggregate(pipeline).to_list(5)
    cats = await db.categories.find({\"user_id\": current[\"id\"]}, {\"_id\": 0}).to_list(200)
    cat_map = {c[\"id\"]: c for c in cats}
    top_categories = []
    for row in top_cat_agg:
        c = cat_map.get(row[\"_id\"])
        top_categories.append({
            \"category_id\": row[\"_id\"],
            \"name\": c[\"name\"] if c else \"Без категории\",
            \"icon\": c[\"icon\"] if c else \"tag\",
            \"color\": c[\"color\"] if c else \"#6B7280\",
            \"total\": round(row[\"total\"], 2),
            \"count\": row[\"count\"],
        })

    # Flow chart: balance over last 14 days
    flow = []
    bal = summary[\"total_balance\"]
    # Walk back day by day from today
    for i in range(14):
        day = today - timedelta(days=i)
        day_start = day.replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
        day_end = day.replace(hour=23, minute=59, second=59).isoformat()
        flow.append({\"date\": day.date().isoformat(), \"balance\": round(bal, 2)})
        # subtract today's net to get yesterday's balance
        pipe = [
            {\"$match\": {\"user_id\": current[\"id\"], \"date\": {\"$gte\": day_start, \"$lte\": day_end}}},
            {\"$group\": {\"_id\": \"$type\", \"total\": {\"$sum\": \"$amount\"}}}
        ]
        agg2 = await db.transactions.aggregate(pipe).to_list(10)
        net = 0
        for r in agg2:
            if r[\"_id\"] == \"income\":
                net += r[\"total\"]
            elif r[\"_id\"] == \"expense\":
                net -= r[\"total\"]
        bal -= net
    flow.reverse()

    return {
        \"summary\": summary,
        \"recent_transactions\": recent,
        \"upcoming_payments\": upcoming[:6],
        \"top_categories\": top_categories,
        \"flow_chart\": flow,
    }


@api_router.get(\"/analytics\")
async def analytics(current=Depends(get_current_user)):
    uid = current[\"id\"]
    today = now_utc()
    month_ago = (today - timedelta(days=30)).isoformat()
    prev_month_start = (today - timedelta(days=60)).isoformat()
    prev_month_end = month_ago

    # Income/Expense this month
    pipe_now = [
        {\"$match\": {\"user_id\": uid, \"date\": {\"$gte\": month_ago}}},
        {\"$group\": {\"_id\": \"$type\", \"total\": {\"$sum\": \"$amount\"}}}
    ]
    agg_now = await db.transactions.aggregate(pipe_now).to_list(10)
    income = next((r[\"total\"] for r in agg_now if r[\"_id\"] == \"income\"), 0)
    expense = next((r[\"total\"] for r in agg_now if r[\"_id\"] == \"expense\"), 0)

    pipe_prev = [
        {\"$match\": {\"user_id\": uid, \"date\": {\"$gte\": prev_month_start, \"$lt\": prev_month_end}}},
        {\"$group\": {\"_id\": \"$type\", \"total\": {\"$sum\": \"$amount\"}}}
    ]
    agg_prev = await db.transactions.aggregate(pipe_prev).to_list(10)
    prev_expense = next((r[\"total\"] for r in agg_prev if r[\"_id\"] == \"expense\"), 0)
    prev_income = next((r[\"total\"] for r in agg_prev if r[\"_id\"] == \"income\"), 0)

    # Category breakdown
    pipe_cat = [
        {\"$match\": {\"user_id\": uid, \"type\": \"expense\", \"date\": {\"$gte\": month_ago}}},
        {\"$group\": {\"_id\": \"$category_id\", \"total\": {\"$sum\": \"$amount\"}}},
        {\"$sort\": {\"total\": -1}}
    ]
    cat_agg = await db.transactions.aggregate(pipe_cat).to_list(50)
    cats = await db.categories.find({\"user_id\": uid}, {\"_id\": 0}).to_list(200)
    cmap = {c[\"id\"]: c for c in cats}
    categories = []
    for r in cat_agg:
        c = cmap.get(r[\"_id\"]) or {\"name\": \"Без категории\", \"color\": \"#6B7280\", \"icon\": \"tag\"}
        categories.append({
            \"category_id\": r[\"_id\"], \"name\": c[\"name\"], \"color\": c[\"color\"], \"icon\": c[\"icon\"],
            \"total\": round(r[\"total\"], 2),
            \"percent\": round(r[\"total\"] / expense * 100, 1) if expense else 0
        })

    # Financial health
    user = await db.users.find_one({\"id\": uid}, {\"_id\": 0, \"password\": 0})
    accounts = await db.accounts.find({\"user_id\": uid, \"is_archived\": {\"$ne\": True}}, {\"_id\": 0}).to_list(100)
    loans = await db.loans.find({\"user_id\": uid}, {\"_id\": 0}).to_list(100)
    subs = await db.subscriptions.find({\"user_id\": uid, \"is_active\": True}, {\"_id\": 0}).to_list(200)
    goals = await db.goals.find({\"user_id\": uid}, {\"_id\": 0}).to_list(100)

    total_balance = sum(a[\"balance\"] for a in accounts)
    monthly_loans = sum(l[\"monthly_payment\"] for l in loans)
    monthly_subs = sum(s[\"amount\"] for s in subs)

    # Score factors (each 0-100, weighted)
    score = 100
    # Loan burden vs income
    if income > 0:
        burden = (monthly_loans + monthly_subs) / income
        if burden > 0.5: score -= 30
        elif burden > 0.3: score -= 15
        elif burden > 0.2: score -= 7
    # Cushion: balance vs avg monthly expense
    if expense > 0:
        cushion_months = total_balance / expense
        if cushion_months < 1: score -= 25
        elif cushion_months < 3: score -= 10
    else:
        if total_balance < 10000: score -= 10
    # Overspend
    if expense > income and income > 0:
        score -= 15
    # No goals
    if not goals: score -= 5
    # Active goals progress on track
    on_track = 0
    for g in goals:
        if g[\"target_amount\"] > 0:
            if g[\"current_amount\"] / g[\"target_amount\"] >= 0.1:
                on_track += 1
    if goals and on_track == 0:
        score -= 5
    score = max(0, min(100, score))

    if score >= 80: health_status = \"Отлично\"
    elif score >= 60: health_status = \"Нормально\"
    elif score >= 40: health_status = \"Риск\"
    else: health_status = \"Критично\"

    return {
        \"income\": round(income, 2),
        \"expense\": round(expense, 2),
        \"net\": round(income - expense, 2),
        \"prev_income\": round(prev_income, 2),
        \"prev_expense\": round(prev_expense, 2),
        \"expense_change_pct\": round((expense - prev_expense) / prev_expense * 100, 1) if prev_expense else 0,
        \"avg_daily\": round(expense / 30, 2),
        \"categories\": categories,
        \"monthly_loans\": round(monthly_loans, 2),
        \"monthly_subs\": round(monthly_subs, 2),
        \"loan_burden_pct\": round(monthly_loans / income * 100, 1) if income else 0,
        \"subs_burden_pct\": round(monthly_subs / income * 100, 1) if income else 0,
        \"health_score\": score,
        \"health_status\": health_status,
    }


@api_router.get(\"/forecast\")
async def forecast(days: int = 30, current=Depends(get_current_user)):
    summary = await compute_financial_summary(current[\"id\"], current)
    avg_daily = summary[\"avg_daily_expense\"]
    points = []
    bal = summary[\"total_balance\"]
    today = now_utc()
    # Get scheduled outflows
    loans = await db.loans.find({\"user_id\": current[\"id\"]}, {\"_id\": 0}).to_list(100)
    subs = await db.subscriptions.find({\"user_id\": current[\"id\"], \"is_active\": True}, {\"_id\": 0}).to_list(200)
    salary_day = current.get(\"salary_day\", 5)
    salary_amount = current.get(\"salary_amount\", 0)
    cashgap_date = None
    for i in range(days + 1):
        d = today + timedelta(days=i)
        # Subtract avg daily
        if i > 0:
            bal -= avg_daily
            # Loan payments
            for l in loans:
                if d.day == min(l.get(\"payment_day\", 1), 28):
                    bal -= l[\"monthly_payment\"]
            # Subscription on date
            for s in subs:
                try:
                    sd = datetime.fromisoformat(s[\"next_payment_date\"].replace(\"Z\", \"+00:00\"))
                    if sd.date() == d.date():
                        bal -= s[\"amount\"]
                except Exception:
                    pass
            # Salary income
            if d.day == salary_day and salary_amount > 0:
                bal += salary_amount
        points.append({\"date\": d.date().isoformat(), \"balance\": round(bal, 2)})
        if bal < 0 and cashgap_date is None:
            cashgap_date = d.date().isoformat()
    return {
        \"points\": points,
        \"cashgap_date\": cashgap_date,
        \"end_balance\": points[-1][\"balance\"] if points else 0,
        \"summary\": summary,
    }


# ================= AI Chat =================
@api_router.post(\"/ai/chat\")
async def ai_chat(data: AIChatIn, current=Depends(get_current_user)):
    uid = current[\"id\"]
    session_id = data.session_id or f\"user-{uid}\"
    # Build context with user's financial snapshot
    summary = await compute_financial_summary(uid, current)
    analytics_data = None
    try:
        # mini analytics inline
        today = now_utc()
        month_ago = (today - timedelta(days=30)).isoformat()
        pipe_cat = [
            {\"$match\": {\"user_id\": uid, \"type\": \"expense\", \"date\": {\"$gte\": month_ago}}},
            {\"$group\": {\"_id\": \"$category_id\", \"total\": {\"$sum\": \"$amount\"}}},
            {\"$sort\": {\"total\": -1}}, {\"$limit\": 5}
        ]
        cat_agg = await db.transactions.aggregate(pipe_cat).to_list(5)
        cats = await db.categories.find({\"user_id\": uid}, {\"_id\": 0}).to_list(200)
        cmap = {c[\"id\"]: c for c in cats}
        top_cats = [{\"name\": cmap.get(r[\"_id\"], {}).get(\"name\", \"?\"), \"total\": r[\"total\"]} for r in cat_agg]
    except Exception:
        top_cats = []

    loans = await db.loans.find({\"user_id\": uid}, {\"_id\": 0}).to_list(100)
    subs = await db.subscriptions.find({\"user_id\": uid, \"is_active\": True}, {\"_id\": 0}).to_list(200)
    goals = await db.goals.find({\"user_id\": uid}, {\"_id\": 0}).to_list(100)

    currency = current.get(\"currency\", \"RUB\")
    context = f\"\"\"Финансовый снимок пользователя {current.get('name', '')} (валюта: {currency}):
- Общий баланс: {summary['total_balance']:.0f} {currency}
- Свободные деньги: {summary['free_money']:.0f} {currency}
- Безопасный дневной лимит: {summary['daily_safe_limit']:.0f} {currency}
- До зарплаты: {summary['days_until_salary']} дн.
- Прогноз остатка к зарплате: {summary['forecast_balance']:.0f} {currency}
- Финансовый статус: {summary['status']}
- Средний расход в день: {summary['avg_daily_expense']:.0f} {currency}
- Платежи по кредитам в мес.: {summary['monthly_loans']:.0f} {currency}
- Подписки в мес.: {summary['monthly_subs']:.0f} {currency}

Топ категорий расходов за 30 дн.: {', '.join([f\"{c['name']} ({c['total']:.0f})\" for c in top_cats]) or 'нет данных'}

Кредиты: {', '.join([f\"{l['name']} (остаток {l['remaining_amount']:.0f}, платёж {l['monthly_payment']:.0f}/мес, ставка {l['interest_rate']}%)\" for l in loans]) or 'нет'}

Подписки: {', '.join([f\"{s['name']} ({s['amount']:.0f}/мес)\" for s in subs]) or 'нет'}

Цели: {', '.join([f\"{g['name']}: {g['current_amount']:.0f}/{g['target_amount']:.0f}\" for g in goals]) or 'нет'}
\"\"\"

    system_message = f\"\"\"Ты — MoneyMind AI, личный финансовый помощник пользователя. Отвечай на русском, кратко, по делу, с конкретными цифрами. Не используй markdown форматирование (никаких ** или ##). Используй простой текст и эмодзи умеренно для акцентов. Давай практичные советы. Если просят рекомендации — называй точные суммы и сроки.

{context}\"\"\"

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=session_id,
            system_message=system_message,
        ).with_model(\"anthropic\", \"claude-sonnet-4-5-20250929\")
        msg = UserMessage(text=data.message)
        reply = await chat.send_message(msg)
        reply_text = str(reply) if reply else \"Не удалось получить ответ.\"
    except Exception as e:
        logger.error(f\"AI chat error: {e}\")
        reply_text = f\"⚠️ Ошибка AI: {str(e)[:200]}\"

    # Save to history
    msg_doc = {
        \"id\": new_id(), \"user_id\": uid, \"session_id\": session_id,
        \"user_message\": data.message, \"ai_response\": reply_text,
        \"created_at\": now_utc().isoformat(),
    }
    await db.ai_messages.insert_one(msg_doc.copy())

    return {\"reply\": reply_text, \"session_id\": session_id}


@api_router.get(\"/ai/history\")
async def ai_history(current=Depends(get_current_user)):
    session_id = f\"user-{current['id']}\"
    items = await db.ai_messages.find({\"user_id\": current[\"id\"], \"session_id\": session_id}, {\"_id\": 0}).sort(\"created_at\", 1).to_list(100)
    return items


@api_router.delete(\"/ai/history\")
async def clear_ai_history(current=Depends(get_current_user)):
    await db.ai_messages.delete_many({\"user_id\": current[\"id\"]})
    return {\"ok\": True}


@api_router.get(\"/\")
async def root():
    return {\"app\": \"MoneyMind AI\", \"status\": \"ok\"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=[\"*\"],
    allow_methods=[\"*\"],
    allow_headers=[\"*\"],
)


@app.on_event(\"shutdown\")
async def shutdown_db_client():
    client.close()
"