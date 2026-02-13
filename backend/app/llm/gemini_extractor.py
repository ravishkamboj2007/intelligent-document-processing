import re
import json
import google.generativeai as genai
import os
from dotenv import load_dotenv

load_dotenv()
genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

model = genai.GenerativeModel("gemini-2.5-flash")

def clean_json(text: str) -> str:
    """
    Extracts JSON object from LLM output safely
    """
    # Remove markdown code fences
    text = re.sub(r"```(?:json)?", "", text)
    text = text.strip()

    # Extract first JSON object
    match = re.search(r"\{[\s\S]*\}", text)
    if not match:
        raise ValueError("No JSON object found")

    return match.group(0)


INVOICE_PROMPT = """
You are an invoice processing system. Extract data from this invoice.

REQUIRED FIELDS:
- invoice_number: string
- invoice_date: YYYY-MM-DD format
- due_date: YYYY-MM-DD format (null if not found)
- vendor: object with name, address, email, phone
- customer: object with name, address (if present)
- line_items: array of objects with description, quantity, unit_price, amount
- subtotal: number
- tax_rate: number (percentage, null if not shown)
- tax_amount: number (null if not shown)
- total: number
- currency: string (USD, EUR, INR, etc.)
- payment_terms: string (null if not found)
- notes: string (null if not found)

OUTPUT FORMAT:
- Return ONLY valid JSON
- Use snake_case keys
- Numbers without currency symbols
- Missing fields as null

OCR TEXT:
{text}
"""


def extract_structured_data(text: str) -> dict:
    prompt = INVOICE_PROMPT.format(text=text)

    response = model.generate_content(prompt)

    try:
        cleaned = clean_json(response.text)
        return json.loads(cleaned)

    except Exception as e:
        return {
            "error": "Invalid JSON from Gemini",
            "exception": str(e),
            "raw_output": response.text
        }
