require('dotenv').config();
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { PDFParse } = require('pdf-parse');
const mammoth = require('mammoth');

const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'secure_resume_checker_secret_key_2026';

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Configure Multer for File Uploads
// Only PDF and DOCX under 5MB allowed
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext === '.pdf' || ext === '.docx') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and DOCX files are allowed.'));
    }
  }
});

// Authentication Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Access token required.' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token.' });
    req.user = user;
    next();
  });
};

// --- AUTH ENDPOINTS ---

// Secure User Sign Up
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = db.createUser(email, hashedPassword);

    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '24h' });
    res.status(201).json({ message: 'User created successfully', token, user });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Secure User Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = db.getUserByEmail(email);
    if (!user) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, user: { id: user.id, email: user.email } });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Check current user session
app.get('/api/auth/me', authenticateToken, (req, res) => {
  const user = db.getUserById(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({ user });
});


// --- RESUME ENDPOINTS ---

// Upload and Review Resume
app.post('/api/resume/upload', authenticateToken, (req, res) => {
  upload.single('resume')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a resume file.' });
    }

    try {
      let parsedText = '';
      const buffer = req.file.buffer;

      // 1. File Parsing
      if (req.file.originalname.toLowerCase().endsWith('.pdf')) {
        const parser = new PDFParse({ data: buffer });
        const pdfData = await parser.getText();
        parsedText = pdfData.text;
      } else if (req.file.originalname.toLowerCase().endsWith('.docx')) {
        const docxResult = await mammoth.extractRawText({ buffer: buffer });
        parsedText = docxResult.value;
      }

      if (!parsedText || parsedText.trim().length === 0) {
        return res.status(400).json({ error: 'Could not extract text from the file.' });
      }

      // 2. AI Review (Optional Gemini API or Local Engine)
      const apiKey = req.headers['x-gemini-key'] || process.env.GEMINI_API_KEY;
      let reviewResult;

      if (apiKey) {
        reviewResult = await analyzeWithGemini(parsedText, apiKey);
      } else {
        reviewResult = analyzeLocally(parsedText);
      }

      // 3. Save Resume in Database
      const savedResume = db.saveResume(
        req.user.id,
        req.file.originalname,
        reviewResult.overall_score,
        reviewResult.suggestions,
        {
          sections: reviewResult.parsed_data.sections,
          category_scores: reviewResult.category_scores,
          text: parsedText // Store for comparison later
        }
      );

      res.status(200).json({
        message: 'Resume reviewed successfully!',
        resume: {
          id: savedResume.id,
          filename: savedResume.filename,
          score: savedResume.score,
          suggestions: savedResume.suggestions,
          parsed_data: savedResume.parsedData
        }
      });

    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Error processing resume. ' + error.message });
    }
  });
});

// Compare Resume with Job Description (Job Match)
app.post('/api/resume/compare', authenticateToken, async (req, res) => {
  const { resume_id, job_description } = req.body;

  if (!resume_id || !job_description) {
    return res.status(400).json({ error: 'Resume ID and Job Description are required.' });
  }

  try {
    const resume = db.getResumeById(resume_id);
    if (!resume) {
      return res.status(404).json({ error: 'Resume not found.' });
    }

    if (resume.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const resumeText = resume.parsed_data.text || '';
    const apiKey = req.headers['x-gemini-key'] || process.env.GEMINI_API_KEY;
    let comparisonResult;

    if (apiKey) {
      comparisonResult = await compareWithGemini(resumeText, job_description, apiKey);
    } else {
      comparisonResult = compareLocally(resumeText, job_description);
    }

    // Save comparison
    db.saveComparison(
      resume.id,
      job_description,
      comparisonResult.match_percentage,
      comparisonResult
    );

    res.json(comparisonResult);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error comparing job description. ' + error.message });
  }
});

// Retrieve User's Resume Upload History
app.get('/api/resumes', authenticateToken, (req, res) => {
  try {
    const resumes = db.getResumesByUserId(req.user.id);
    // Remove full text from list view to keep payload light
    const cleanResumes = resumes.map(r => {
      const { text, ...cleanData } = r.parsed_data;
      return {
        id: r.id,
        filename: r.filename,
        score: r.score,
        suggestions: r.suggestions,
        parsed_data: cleanData,
        created_at: r.created_at
      };
    });
    res.json(cleanResumes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Retrieve Details of a Specific Resume Review (including past comparisons)
app.get('/api/resumes/:id', authenticateToken, (req, res) => {
  try {
    const resume = db.getResumeById(req.params.id);
    if (!resume) {
      return res.status(404).json({ error: 'Resume not found.' });
    }

    if (resume.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const comparisons = db.getComparisonsByResumeId(resume.id);

    res.json({
      resume,
      comparisons
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


// --- LOCAL MOCK SCORING & COMPARING ENGINES ---

function analyzeLocally(text) {
  const textLower = text.toLowerCase();
  
  // 1. Extracted Sections & Details
  const emails = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const phones = text.match(/\+?[0-9\s-]{10,20}/g) || [];
  
  // Basic Section Spotting
  const hasSkills = /skills|technologies|proficiencies|languages/i.test(text);
  const hasExperience = /experience|employment|work history|career/i.test(text);
  const hasEducation = /education|academic|university|degree|school/i.test(text);
  
  // Skills extraction matching
  const commonSkills = [
    'javascript', 'python', 'java', 'c++', 'html', 'css', 'typescript', 'react', 'node', 
    'express', 'sql', 'nosql', 'mongodb', 'git', 'aws', 'docker', 'kubernetes', 'ci/cd', 
    'project management', 'communication', 'leadership', 'analytics', 'marketing', 'sales',
    'scrum', 'agile', 'figma', 'excel', 'machine learning', 'data science'
  ];
  
  const extractedSkills = commonSkills.filter(skill => {
    const regex = new RegExp(`\\b${skill.replace('+', '\\+')}\\b`, 'i');
    return regex.test(textLower);
  });

  // 2. Score Categories (0-100)
  // Grammar & Style
  let grammarScore = 90;
  // Deduct for too many buzzwords/fillers
  const buzzwords = ['synergy', 'go-getter', 'detail-oriented', 'hardworking', 'dynamic'];
  buzzwords.forEach(word => {
    if (textLower.includes(word)) grammarScore -= 3;
  });
  grammarScore = Math.max(50, grammarScore);

  // Formatting & Layout
  let formattingScore = 40;
  if (emails.length > 0) formattingScore += 20;
  if (phones.length > 0) formattingScore += 20;
  if (text.length > 400 && text.length < 4000) formattingScore += 20; // Ideal length range
  formattingScore = Math.min(100, formattingScore);

  // Structure & Organization
  let structureScore = 40;
  if (hasSkills) structureScore += 20;
  if (hasExperience) structureScore += 20;
  if (hasEducation) structureScore += 20;
  structureScore = Math.min(100, structureScore);

  // Content & Keywords
  let contentScore = 50;
  const actionVerbs = ['led', 'managed', 'developed', 'designed', 'implemented', 'created', 'optimized', 'increased'];
  const verbCount = actionVerbs.filter(verb => textLower.includes(verb)).length;
  contentScore += verbCount * 5;
  contentScore += Math.min(20, extractedSkills.length * 2);
  contentScore = Math.min(100, contentScore);

  const overallScore = Math.round((grammarScore + formattingScore + structureScore + contentScore) / 4);

  // 3. Generate Actionable Suggestions
  const suggestions = [];
  if (emails.length === 0 && phones.length === 0) {
    suggestions.push('Add clear contact information (email and phone number) at the top of your resume.');
  }
  if (!hasSkills) {
    suggestions.push('Create a dedicated "Skills" or "Technologies" section to clearly highlight your technical proficiencies.');
  }
  if (!hasExperience) {
    suggestions.push('Include a detailed "Experience" section detailing your roles, responsibilities, and key accomplishments.');
  }
  if (verbCount < 3) {
    suggestions.push('Begin bullet points with strong action verbs (e.g., "Led team deployment", "Optimized database performance") instead of passive descriptions.');
  }
  if (extractedSkills.length < 5) {
    suggestions.push('Add more industry-specific keywords and technical skills to pass Applicant Tracking Systems (ATS).');
  }
  if (text.split(/\s+/).length < 200) {
    suggestions.push('Expand your resume descriptions to give details of the business value and results of your contributions.');
  }
  if (text.split(/\s+/).length > 1000) {
    suggestions.push('Your resume is quite wordy. Consolidate your roles to fit onto 1-2 pages max (under 800 words).');
  }

  // Ensure at least 3 tips are always provided
  if (suggestions.length < 3) {
    suggestions.push('Quantify your results using metrics (e.g., "reduced latency by 30%", "managed budget of $50k").');
  }
  if (suggestions.length < 3) {
    suggestions.push('Ensure styling, bullet indents, and date formats are uniform across all sections.');
  }
  if (suggestions.length < 3) {
    suggestions.push('Tailor the professional summary to match the exact requirements of your target job profile.');
  }

  return {
    overall_score: overallScore,
    category_scores: {
      grammar: grammarScore,
      formatting: formattingScore,
      structure: structureScore,
      keywords: contentScore
    },
    suggestions: suggestions.slice(0, 5), // Return up to 5
    parsed_data: {
      sections: {
        skills: extractedSkills,
        contact: {
          email: emails[0] || 'Not found',
          phone: phones[0] || 'Not found'
        },
        has_experience: hasExperience,
        has_education: hasEducation
      }
    }
  };
}

function compareLocally(resumeText, jobDescription) {
  const resumeWords = new Set(resumeText.toLowerCase().match(/\b[a-z]{3,}\b/g) || []);
  const jobWords = jobDescription.toLowerCase().match(/\b[a-z]{3,}\b/g) || [];
  
  // Stop words to filter out
  const stopWords = new Set([
    'the', 'and', 'for', 'you', 'with', 'that', 'this', 'our', 'are', 'your', 'will', 
    'have', 'from', 'their', 'about', 'more', 'can', 'who', 'what', 'which', 'their',
    'been', 'has', 'had', 'should', 'would', 'could', 'must'
  ]);

  // Tech domain important words (heuristics keyword extraction)
  const isKeyword = (word) => {
    if (stopWords.has(word)) return false;
    // Standard words filter out simple verbs/adjectives
    const simpleWords = ['required', 'duties', 'responsibility', 'work', 'job', 'team', 'ability', 'candidate', 'ideal', 'experience', 'join', 'plus'];
    return !simpleWords.includes(word);
  };

  const jobKeywords = [...new Set(jobWords.filter(isKeyword))];
  
  const matching = [];
  const missing = [];

  jobKeywords.forEach(kw => {
    // Basic match
    if (resumeWords.has(kw)) {
      matching.push(kw);
    } else {
      missing.push(kw);
    }
  });

  const totalKeywords = jobKeywords.length || 1;
  const matchPercentage = Math.round((matching.length / totalKeywords) * 100);

  // Suggestions for matching
  const suggestions = [];
  if (missing.length > 0) {
    const displayMissing = missing.slice(0, 4);
    suggestions.push(`Incorporate missing keywords in your resume: ${displayMissing.join(', ')}.`);
  }
  if (matchPercentage < 50) {
    suggestions.push('Your resume is missing a significant number of keywords listed in the job description. Consider customizing your skills and experience headers.');
  } else {
    suggestions.push('Strong keyword overlap! Focus on explaining *how* you applied these skills in your past roles using metrics.');
  }
  suggestions.push('Review the job requirements and verify that any certifications or educational credentials requested are visible on your resume.');

  return {
    match_percentage: matchPercentage,
    matching_keywords: matching,
    missing_keywords: missing,
    suggestions: suggestions
  };
}


// --- GEMINI REAL AI INTEGRATION ---

async function analyzeWithGemini(text, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
  
  const prompt = `
You are an expert resume reviewer and HR screening systems developer. 
Analyze this resume text and provide a structured JSON response evaluating its details.
Ensure the output JSON strictly follows this schema:
{
  "overall_score": <int between 0 and 100>,
  "category_scores": {
    "grammar": <int between 0 and 100>,
    "formatting": <int between 0 and 100>,
    "structure": <int between 0 and 100>,
    "keywords": <int between 0 and 100>
  },
  "suggestions": [
    "<string: actionable tip 1 (clear, specific, starting with an active verb if possible)>",
    "<string: actionable tip 2>",
    "<string: actionable tip 3>",
    ... at least 3, max 5 suggestions ...
  ],
  "parsed_data": {
    "sections": {
      "skills": ["<string skill 1>", "<string skill 2>", ...],
      "contact": {
        "email": "<string email or Not found>",
        "phone": "<string phone or Not found>"
      },
      "has_experience": <boolean>,
      "has_education": <boolean>
    }
  }
}

Do not return any markdown code block wrap like \`\`\`json. Return only the raw JSON.

Resume Text:
${text}
`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }]
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API Call failed: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const rawText = data.candidates[0].content.parts[0].text.trim();
  
  // Clean JSON block format if returned
  const cleanedText = rawText.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
  return JSON.parse(cleanedText);
}

async function compareWithGemini(resumeText, jobDescription, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
  
  const prompt = `
You are an expert Recruiter comparing a candidate's resume with a target Job Description.
Evaluate how well the resume text matches the job description, and output a structured JSON object containing:
{
  "match_percentage": <int between 0 and 100 representing job fit>,
  "matching_keywords": ["<string skill/term 1>", "<string skill/term 2>", ...],
  "missing_keywords": ["<string missing skill/term 1>", "<string missing skill/term 2>", ...],
  "suggestions": [
    "<string suggestion 1>",
    "<string suggestion 2>",
    "<string suggestion 3>"
  ]
}

Do not return any markdown block. Just raw JSON.

Resume Text:
${resumeText}

Job Description:
${jobDescription}
`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }]
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API Call failed: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const rawText = data.candidates[0].content.parts[0].text.trim();
  const cleanedText = rawText.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
  return JSON.parse(cleanedText);
}


// --- START SERVER ---
app.listen(PORT, () => {
  console.log(`Server started on http://localhost:${PORT}`);
});
