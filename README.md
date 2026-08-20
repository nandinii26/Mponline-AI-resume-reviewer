# AI Based Resume Reviewer
AI-powered tool that scores resumes, suggests improvements, and matches them against job descriptions.

## 📌 About
The AI Based Resume Reviewer is a web tool that helps job seekers check their resume before applying for a job. 
Users upload their resume, and the system uses AI to evaluate its quality, give it a score, and suggest improvements. 
It can also compare the resume against a job description to show how well it matches — helping job seekers get instant, 
easy-to-understand feedback so they can improve their chances of getting hired.

## ✨ Features

- **Resume Upload** — Upload a resume in PDF or DOCX format (max 5 MB)
- **AI Review & Scoring** — Get an overall score (0–100) based on grammar, formatting, keywords, and structure
- **Suggestions** — Receive actionable tips to improve your resume
- **Job Matching** — Compare your resume against a job description to see a match percentage
- **Report Download** — Download a summary report as a PDF

## 👥 Users & Roles

- **Job Seeker** — Sign up, upload resume, view score and suggestions, download report
- **Admin** — Manage user accounts and update AI review rules
- **Recruiter** *(optional)* — Upload a job description and compare it with a candidate's resume

## 🛠️ Tech Stack

**Frontend**
- React.js
- Tailwind CSS
- Axios

**Backend / API**
- Python (FastAPI)
- JWT (authentication & role-based access)

**Database**
- PostgreSQL
- SQLAlchemy (ORM)

**Resume Parsing**
- PyMuPDF / pdfplumber (PDF text extraction)
- python-docx (DOCX text extraction)
- spaCy / NLTK (skill & entity extraction)

## 📄 Project Documents

- `requirement analysis Group 7.docx` — Business requirements, user stories, acceptance criteria
- `Database_Design_Group_7.docx` — Database schema and table relationships
- `Sprint_Planning_Web_API_Module_Group7.docx` — Agile sprint plan for the Web API module

## 👨‍💻 Contributors
Group 7
