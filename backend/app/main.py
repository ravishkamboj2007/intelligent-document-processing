from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel
from typing import Optional, List
import shutil
import os
import traceback
import io
import csv
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, Border, Side, PatternFill

from app.ocr.ocr_engine import extract_text_from_image, extract_text_from_pdf
from app.llm.gemini_extractor import extract_structured_data

app = FastAPI(title="Document AI", description="Extract structured data from documents")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = "data"
os.makedirs(UPLOAD_DIR, exist_ok=True)

# Frontend path
FRONTEND_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "frontend")


@app.post("/api/upload")
async def upload_and_extract(file: UploadFile = File(...)):
    try:
        path = os.path.join(UPLOAD_DIR, file.filename)

        with open(path, "wb") as f:
            shutil.copyfileobj(file.file, f)

        if file.filename.lower().endswith(".pdf"):
            text = extract_text_from_pdf(path)
        else:
            text = extract_text_from_image(path)

        structured = extract_structured_data(text)

        return {
            "filename": file.filename,
            "raw_text": text,
            "structured_output": structured
        }
    except Exception as e:
        print(f"Error processing file: {e}")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/health")
async def health_check():
    return {"status": "ok"}


# ===== Pydantic Models for Export =====
class LineItem(BaseModel):
    description: Optional[str] = None
    quantity: Optional[float] = None
    unit_price: Optional[float] = None
    amount: Optional[float] = None


class Vendor(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None


class Customer(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None


class InvoiceData(BaseModel):
    invoice_number: Optional[str] = None
    invoice_date: Optional[str] = None
    due_date: Optional[str] = None
    vendor: Optional[Vendor] = None
    customer: Optional[Customer] = None
    line_items: Optional[List[LineItem]] = None
    subtotal: Optional[float] = None
    tax_rate: Optional[float] = None
    tax_amount: Optional[float] = None
    total: Optional[float] = None
    currency: Optional[str] = None
    payment_terms: Optional[str] = None
    notes: Optional[str] = None


# ===== Export Endpoints =====
@app.post("/api/export/csv")
async def export_csv(data: InvoiceData):
    """Export invoice data to CSV format"""
    output = io.StringIO()
    writer = csv.writer(output)

    # Header info
    writer.writerow(["Invoice Export"])
    writer.writerow([])
    writer.writerow(["Invoice Number", data.invoice_number or ""])
    writer.writerow(["Invoice Date", data.invoice_date or ""])
    writer.writerow(["Due Date", data.due_date or ""])
    writer.writerow(["Currency", data.currency or ""])
    writer.writerow(["Payment Terms", data.payment_terms or ""])
    writer.writerow([])

    # Vendor info
    writer.writerow(["Vendor Information"])
    if data.vendor:
        writer.writerow(["Name", data.vendor.name or ""])
        writer.writerow(["Address", data.vendor.address or ""])
        writer.writerow(["Email", data.vendor.email or ""])
        writer.writerow(["Phone", data.vendor.phone or ""])
    writer.writerow([])

    # Customer info
    writer.writerow(["Customer Information"])
    if data.customer:
        writer.writerow(["Name", data.customer.name or ""])
        writer.writerow(["Address", data.customer.address or ""])
    writer.writerow([])

    # Line items
    writer.writerow(["Line Items"])
    writer.writerow(["Description", "Quantity", "Unit Price", "Amount"])
    if data.line_items:
        for item in data.line_items:
            writer.writerow([
                item.description or "",
                item.quantity or "",
                item.unit_price or "",
                item.amount or ""
            ])
    writer.writerow([])

    # Totals
    writer.writerow(["Summary"])
    writer.writerow(["Subtotal", data.subtotal or ""])
    writer.writerow(["Tax Rate (%)", data.tax_rate or ""])
    writer.writerow(["Tax Amount", data.tax_amount or ""])
    writer.writerow(["Total", data.total or ""])

    if data.notes:
        writer.writerow([])
        writer.writerow(["Notes", data.notes])

    output.seek(0)
    filename = f"invoice_{data.invoice_number or 'export'}.csv"

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@app.post("/api/export/excel")
async def export_excel(data: InvoiceData):
    """Export invoice data to Excel format with formatting"""
    wb = Workbook()
    ws = wb.active
    ws.title = "Invoice"

    # Styles
    header_font = Font(bold=True, size=14)
    section_font = Font(bold=True, size=11)
    header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
    header_font_white = Font(bold=True, color="FFFFFF")
    thin_border = Border(
        left=Side(style='thin'),
        right=Side(style='thin'),
        top=Side(style='thin'),
        bottom=Side(style='thin')
    )

    row = 1

    # Title
    ws.cell(row=row, column=1, value="INVOICE").font = Font(bold=True, size=18)
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=4)
    row += 2

    # Invoice details
    details = [
        ("Invoice Number:", data.invoice_number or "N/A"),
        ("Invoice Date:", data.invoice_date or "N/A"),
        ("Due Date:", data.due_date or "N/A"),
        ("Currency:", data.currency or "N/A"),
        ("Payment Terms:", data.payment_terms or "N/A"),
    ]
    for label, value in details:
        ws.cell(row=row, column=1, value=label).font = section_font
        ws.cell(row=row, column=2, value=value)
        row += 1
    row += 1

    # Vendor section
    ws.cell(row=row, column=1, value="Vendor Information").font = section_font
    row += 1
    if data.vendor:
        vendor_info = [
            ("Name:", data.vendor.name),
            ("Address:", data.vendor.address),
            ("Email:", data.vendor.email),
            ("Phone:", data.vendor.phone),
        ]
        for label, value in vendor_info:
            ws.cell(row=row, column=1, value=label)
            ws.cell(row=row, column=2, value=value or "")
            row += 1
    row += 1

    # Customer section
    ws.cell(row=row, column=1, value="Customer Information").font = section_font
    row += 1
    if data.customer:
        ws.cell(row=row, column=1, value="Name:")
        ws.cell(row=row, column=2, value=data.customer.name or "")
        row += 1
        ws.cell(row=row, column=1, value="Address:")
        ws.cell(row=row, column=2, value=data.customer.address or "")
        row += 1
    row += 1

    # Line items header
    ws.cell(row=row, column=1, value="Line Items").font = section_font
    row += 1

    headers = ["Description", "Quantity", "Unit Price", "Amount"]
    for col, header in enumerate(headers, 1):
        cell = ws.cell(row=row, column=col, value=header)
        cell.font = header_font_white
        cell.fill = header_fill
        cell.border = thin_border
        cell.alignment = Alignment(horizontal='center')
    row += 1

    # Line items data
    if data.line_items:
        for item in data.line_items:
            ws.cell(row=row, column=1, value=item.description or "").border = thin_border
            ws.cell(row=row, column=2, value=item.quantity or 0).border = thin_border
            ws.cell(row=row, column=3, value=item.unit_price or 0).border = thin_border
            ws.cell(row=row, column=4, value=item.amount or 0).border = thin_border
            row += 1
    row += 1

    # Summary section
    ws.cell(row=row, column=3, value="Subtotal:").font = section_font
    ws.cell(row=row, column=4, value=data.subtotal or 0)
    row += 1

    if data.tax_rate:
        ws.cell(row=row, column=3, value=f"Tax ({data.tax_rate}%):")
        ws.cell(row=row, column=4, value=data.tax_amount or 0)
        row += 1

    ws.cell(row=row, column=3, value="Total:").font = Font(bold=True, size=12)
    ws.cell(row=row, column=4, value=data.total or 0).font = Font(bold=True, size=12)
    row += 2

    # Notes
    if data.notes:
        ws.cell(row=row, column=1, value="Notes:").font = section_font
        row += 1
        ws.cell(row=row, column=1, value=data.notes)

    # Adjust column widths
    ws.column_dimensions['A'].width = 25
    ws.column_dimensions['B'].width = 15
    ws.column_dimensions['C'].width = 15
    ws.column_dimensions['D'].width = 15

    # Save to BytesIO
    output = io.BytesIO()
    wb.save(output)
    output.seek(0)

    filename = f"invoice_{data.invoice_number or 'export'}.xlsx"

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


# Serve frontend files
@app.get("/")
async def serve_index():
    return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))


@app.get("/{filename:path}")
async def serve_static(filename: str):
    # Don't serve if it's an API route
    if filename.startswith("api/"):
        raise HTTPException(status_code=404)

    file_path = os.path.join(FRONTEND_DIR, filename)
    if os.path.exists(file_path) and os.path.isfile(file_path):
        return FileResponse(file_path)

    # Fallback to index.html for SPA routing
    return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))
