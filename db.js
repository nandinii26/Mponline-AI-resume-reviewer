const { DatabaseSync } = require('node:sqlite');
const path = require('path');

// Initialize database
const dbPath = path.join(__dirname, 'resume_checker.db');
const db = new DatabaseSync(dbPath);

// Create tables if they do not exist
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS resumes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    filename TEXT NOT NULL,
    score INTEGER NOT NULL,
    suggestions TEXT NOT NULL, -- JSON string
    parsed_data TEXT NOT NULL,  -- JSON string
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS comparisons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    resume_id INTEGER NOT NULL,
    job_description TEXT NOT NULL,
    match_percentage INTEGER NOT NULL,
    comparison_details TEXT NOT NULL, -- JSON string
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(resume_id) REFERENCES resumes(id) ON DELETE CASCADE
  );
`);

// Database helper functions
const dbHelper = {
  // User operations
  createUser(email, passwordHash) {
    try {
      const stmt = db.prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)');
      const result = stmt.run(email, passwordHash);
      return { id: result.lastInsertRowid, email };
    } catch (error) {
      if (error.message.includes('UNIQUE constraint failed')) {
        throw new Error('Email already exists');
      }
      throw error;
    }
  },

  getUserByEmail(email) {
    const stmt = db.prepare('SELECT * FROM users WHERE email = ?');
    return stmt.get(email);
  },

  getUserById(id) {
    const stmt = db.prepare('SELECT id, email, created_at FROM users WHERE id = ?');
    return stmt.get(id);
  },

  // Resume operations
  saveResume(userId, filename, score, suggestions, parsedData) {
    const stmt = db.prepare(`
      INSERT INTO resumes (user_id, filename, score, suggestions, parsed_data)
      VALUES (?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      userId,
      filename,
      score,
      JSON.stringify(suggestions),
      JSON.stringify(parsedData)
    );
    return {
      id: result.lastInsertRowid,
      userId,
      filename,
      score,
      suggestions,
      parsedData
    };
  },

  getResumesByUserId(userId) {
    const stmt = db.prepare('SELECT * FROM resumes WHERE user_id = ? ORDER BY created_at DESC');
    const rows = stmt.all(userId);
    return rows.map(row => ({
      ...row,
      suggestions: JSON.parse(row.suggestions),
      parsed_data: JSON.parse(row.parsed_data)
    }));
  },

  getResumeById(id) {
    const stmt = db.prepare('SELECT * FROM resumes WHERE id = ?');
    const row = stmt.get(id);
    if (!row) return null;
    return {
      ...row,
      suggestions: JSON.parse(row.suggestions),
      parsed_data: JSON.parse(row.parsed_data)
    };
  },

  // Comparison operations
  saveComparison(resumeId, jobDescription, matchPercentage, comparisonDetails) {
    const stmt = db.prepare(`
      INSERT INTO comparisons (resume_id, job_description, match_percentage, comparison_details)
      VALUES (?, ?, ?, ?)
    `);
    const result = stmt.run(
      resumeId,
      jobDescription,
      matchPercentage,
      JSON.stringify(comparisonDetails)
    );
    return {
      id: result.lastInsertRowid,
      resumeId,
      jobDescription,
      matchPercentage,
      comparisonDetails
    };
  },

  getComparisonsByResumeId(resumeId) {
    const stmt = db.prepare('SELECT * FROM comparisons WHERE resume_id = ? ORDER BY created_at DESC');
    const rows = stmt.all(resumeId);
    return rows.map(row => ({
      ...row,
      comparison_details: JSON.parse(row.comparison_details)
    }));
  }
};

module.exports = dbHelper;
