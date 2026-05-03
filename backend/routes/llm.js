const express = require('express');
const auth = require('../middleware/auth');
const axios = require('axios');
const LearningPath = require('../models/LearningPath');
const router = express.Router();

const User = require('../models/User');
const Resource = require('../models/Resource');

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

async function callGroq(messages) {
  // Check for GROQ_API_KEY
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || apiKey === 'your_groq_api_key_here') {
    return generateMockResponse(messages.map(m => m.content).join(' '));
  }

  try {
    const response = await axios.post(GROQ_API_URL, {
      model: 'llama-3.1-8b-instant',
      messages,
      temperature: 0.4,
    }, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      }
    });
    return response.data.choices[0].message.content;
  } catch (err) {
    console.error('Groq API error:', err.response?.data || err.message);
    return generateMockResponse(messages.map(m => m.content).join(' '));
  }
}

function generateMockResponse(prompt) {
  if (prompt.includes('explain')) {
    return "This resource is highly recommended because it covers fundamental concepts with practical examples. It has strong community support and is regularly updated.";
  }
  if (prompt.includes('Learning Path Generator')) {
    return JSON.stringify({
      title: "Complete Learning Path",
      duration: "8 weeks",
      weeks: [
        {
          week: 1, focus: "Setup & Fundamentals",
          concepts: ["Core syntax", "Variables & data types", "Control flow"],
          tasks: ["Install development environment", "Write your first program", "Practice variables and operators", "Complete 5 coding exercises"],
          project: "Build a simple calculator application",
          resources: [
            { type: "youtube", query: "beginner programming tutorial 2024" },
            { type: "article", query: "getting started with programming basics" }
          ]
        },
        {
          week: 2, focus: "Data Structures",
          concepts: ["Arrays", "Strings", "Objects/Dictionaries", "Sets"],
          tasks: ["Implement array operations", "Practice string manipulation", "Build a data structure from scratch", "Solve 10 practice problems"],
          project: "Build a contact manager CLI application",
          resources: [
            { type: "youtube", query: "data structures tutorial for beginners" },
            { type: "github", query: "data structures practice problems" }
          ]
        },
        {
          week: 3, focus: "Functions & OOP",
          concepts: ["Functions", "Scope & closures", "Classes", "Inheritance"],
          tasks: ["Write reusable functions", "Understand scope rules", "Create a class hierarchy", "Implement polymorphism"],
          project: "Build a library management system using OOP",
          resources: [
            { type: "youtube", query: "object oriented programming tutorial" },
            { type: "article", query: "OOP design patterns for beginners" }
          ]
        },
        {
          week: 4, focus: "Working with APIs & Data",
          concepts: ["HTTP basics", "REST APIs", "JSON parsing", "File I/O"],
          tasks: ["Make API requests", "Parse JSON responses", "Read/write files", "Build a data pipeline"],
          project: "Build a weather app that fetches live data from a public API",
          resources: [
            { type: "youtube", query: "REST API tutorial for beginners 2024" },
            { type: "github", query: "public APIs list for practice projects" }
          ]
        },
        {
          week: 5, focus: "Databases & Persistence",
          concepts: ["SQL basics", "CRUD operations", "Database design", "ORMs"],
          tasks: ["Set up a database", "Write CRUD queries", "Design a schema", "Connect database to application"],
          project: "Build a task management app with database storage",
          resources: [
            { type: "youtube", query: "SQL database tutorial for beginners" },
            { type: "article", query: "database design best practices" }
          ]
        },
        {
          week: 6, focus: "Web Development Basics",
          concepts: ["HTML/CSS", "DOM manipulation", "Event handling", "Responsive design"],
          tasks: ["Build a static webpage", "Add interactivity with JS", "Make it responsive", "Deploy to hosting"],
          project: "Build a personal portfolio website",
          resources: [
            { type: "youtube", query: "web development full course 2024" },
            { type: "github", query: "portfolio website template examples" }
          ]
        },
        {
          week: 7, focus: "Frameworks & Tools",
          concepts: ["Version control with Git", "Package managers", "Frameworks overview", "Testing basics"],
          tasks: ["Learn Git workflow", "Set up a project with package manager", "Explore a popular framework", "Write unit tests"],
          project: "Rebuild a previous project using a framework",
          resources: [
            { type: "youtube", query: "git and github tutorial for beginners" },
            { type: "article", query: "choosing your first programming framework" }
          ]
        },
        {
          week: 8, focus: "Capstone & Portfolio",
          concepts: ["Project architecture", "Code review", "Deployment", "Documentation"],
          tasks: ["Plan a full project", "Implement core features", "Write documentation", "Deploy and present"],
          project: "Build a full-stack capstone project combining everything learned",
          resources: [
            { type: "youtube", query: "full stack project tutorial 2024" },
            { type: "github", query: "full stack project ideas for beginners" }
          ]
        }
      ]
    });
  }
  return "I'd be happy to help you with your learning journey! Based on your interests, I recommend focusing on building practical projects alongside theoretical learning.";
}

// Explain a recommendation
router.post('/explain', auth, async (req, res) => {
  try {
    const { resource, userSkills } = req.body;
    const prompt = `You are an AI learning assistant. Please explain why this learning resource is recommended for the user.

Resource: "${resource.title}"
Description: ${resource.description}
Topic: ${resource.topic}
Difficulty: ${resource.difficulty}
Source: ${resource.source}
User Skills: ${userSkills?.join(', ') || 'Not specified'}

Provide a concise, helpful explanation of why this resource is a good fit. Keep it to 2-3 sentences.`;

    const messages = [{ role: 'user', content: prompt }];
    const explanation = await callGroq(messages);
    res.json({ explanation });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Generate learning path
router.post('/learning-path', auth, async (req, res) => {
  try {
    const { topic, currentLevel, goals, duration } = req.body;
    const prompt = `You are a Learning Path Generator.

STRICT RULES:
- Return ONLY valid JSON (no markdown formatting, no backticks, no explanations)
- DO NOT generate fake links or URLs
- If unsure about resources, return search queries instead of URLs
- Ensure all concepts are accurate and follow industry standards
- Learning path must be practical and job-oriented

## INPUT:
- topic: "${topic}"
- level: "${currentLevel || 'Beginner'}"
- goal: "${goals || 'Master the topic with practical projects'}"
${duration ? `- requested duration: "${duration}"` : ''}

## OUTPUT FORMAT:

{
  "title": "string",
  "duration": "string",
  "weeks": [
    {
      "week": number,
      "focus": "string",
      "concepts": ["string"],
      "tasks": ["string"],
      "project": "string",
      "resources": [
        {
          "type": "youtube | github | article",
          "query": "search query only (no links)"
        }
      ]
    }
  ]
}

## GUIDELINES:
- Determine the optimal number of weeks based on the topic complexity, user goals, and requested duration.
- Follow real-world roadmap (basics -> intermediate -> advanced -> projects)
- Include at least 1 project every 2-3 weeks
- Keep tasks actionable and specific
- DO NOT hallucinate tools, libraries, or links
- Prefer widely used tools and frameworks
- Each week should have 3-5 concepts, 4-6 tasks, and 2-3 resources
- Make projects progressively more complex

Return ONLY the raw JSON object, without any markdown code block wrappers (\`\`\`json).`;

    const messages = [{ role: 'user', content: prompt }];
    const response = await callGroq(messages);
    let pathData;
    try {
      const match = response.match(/\{[\s\S]*\}/);
      const jsonStr = match ? match[0] : response;
      pathData = JSON.parse(jsonStr);
    } catch {
      console.log("error in learning path generator")
      pathData = JSON.parse(generateMockResponse('Learning Path Generator'));
    }

    // Ensure tasks are in the correct format with done status
    if (pathData.weeks) {
      pathData.weeks = pathData.weeks.map((week) => ({
        ...week,
        tasks: (week.tasks || []).map((t) =>
          typeof t === 'string' ? { text: t, done: false } : { text: t.text || t, done: false }
        ),
        projectDone: false,
      }));
    }

    res.json(pathData);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Save a learning path
router.post('/learning-path/save', auth, async (req, res) => {
  try {
    const { title, duration, topic, currentLevel, goals, weeks } = req.body;
    const path = new LearningPath({
      userId: req.user.userId,
      title,
      duration,
      topic,
      currentLevel,
      goals,
      weeks,
    });
    await path.save();
    res.json(path);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all saved learning paths for user
router.get('/learning-paths', auth, async (req, res) => {
  try {
    const paths = await LearningPath.find({ userId: req.user.userId }).sort({ createdAt: -1 });
    res.json(paths);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a learning path
router.delete('/learning-path/:id', auth, async (req, res) => {
  try {
    const path = await LearningPath.findOneAndDelete({ _id: req.params.id, userId: req.user.userId });
    if (!path) return res.status(404).json({ error: 'Path not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update a task or project status in a week
router.put('/learning-path/:id/week/:weekNum', auth, async (req, res) => {
  try {
    const { taskIndex, done, projectDone } = req.body;
    const path = await LearningPath.findOne({ _id: req.params.id, userId: req.user.userId });
    if (!path) return res.status(404).json({ error: 'Path not found' });

    const weekNum = parseInt(req.params.weekNum);
    const week = path.weeks.find(w => w.week === weekNum);
    if (!week) return res.status(404).json({ error: 'Week not found' });

    // Update a task
    if (taskIndex !== undefined && week.tasks[taskIndex]) {
      week.tasks[taskIndex].done = done;
    }

    // Update project status
    if (projectDone !== undefined) {
      week.projectDone = projectDone;
    }

    await path.save();
    res.json(path);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Chat with AI assistant
router.post('/chat', auth, async (req, res) => {
  try {
    const { message, history, context } = req.body;
    
    // Fetch user saved resources to include as context!
    const user = await User.findById(req.user.userId).populate('savedResources');
    let savedResourcesContext = '';
    
    if (user && user.savedResources && user.savedResources.length > 0) {
      savedResourcesContext = 'The user has saved the following learning resources:\n' + 
        user.savedResources.map(r => `- ${r.title} (${r.source}): ${r.url} - ${r.description}`).join('\n') + '\n\n';
    }

    const systemPrompt = `You are RecMind, an AI learning assistant. Help the user with their learning questions.
${context ? `Context: ${context}\n` : ''}
${savedResourcesContext}
Provide a helpful, concise response focused on learning guidance. If they ask about specific topics, recommend learning approaches and resources. If they ask about their saved resources, use the context provided.`;

    const messages = [{ role: 'system', content: systemPrompt }];
    
    if (history && history.length > 0) {
      history.forEach(h => {
        messages.push({
          role: h.role === 'assistant' ? 'assistant' : 'user',
          content: h.content
        });
      });
    }
    
    messages.push({ role: 'user', content: message });

    const response = await callGroq(messages);
    res.json({ response });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
