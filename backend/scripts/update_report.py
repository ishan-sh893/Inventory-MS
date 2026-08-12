import os
from docx import Document
from docx.shared import Inches

def main():
    doc_path = "IMS_Final_Year_Project_Report.docx"
    doc = Document(doc_path)
    
    screenshots = [
        {"path": "frontend/screenshot_login.png", "title": "Figure: User Login Interface"},
        {"path": "frontend/screenshot_dashboard.png", "title": "Figure: Application Interface"},
    ]
    
    # Add a heading for screenshots using a normal paragraph
    doc.add_paragraph('System Screenshots').bold = True
    
    for screenshot in screenshots:
        if os.path.exists(screenshot["path"]):
            print(f"Adding {screenshot['path']}...")
            doc.add_picture(screenshot["path"], width=Inches(6.0))
            p = doc.add_paragraph(screenshot["title"])
            p.italic = True
            doc.add_paragraph() # Empty paragraph for spacing
        else:
            print(f"Warning: {screenshot['path']} not found")
            
    doc.save(doc_path)
    print("Document saved successfully to", doc_path)

if __name__ == "__main__":
    main()
