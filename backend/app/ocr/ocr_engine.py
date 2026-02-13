from paddleocr import PaddleOCR
from pdf2image import convert_from_path
import tempfile
import os

ocr = PaddleOCR(use_angle_cls=False, lang="en")

def extract_text_from_image(image_path: str) -> str:
    result = ocr.ocr(image_path)
    lines = []

    if result:
        for line in result:
            for word in line:
                lines.append(word[1][0])

    return "\n".join(lines)


def extract_text_from_pdf(pdf_path: str) -> str:
    pages = convert_from_path(pdf_path, dpi=300)
    full_text = []

    for page in pages:
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            page.save(tmp.name, "PNG")
            text = extract_text_from_image(tmp.name)
            full_text.append(text)

        os.unlink(tmp.name)

    return "\n".join(full_text)
