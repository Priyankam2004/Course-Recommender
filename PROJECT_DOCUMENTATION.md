# RecMind: AI-Powered Learning Resource Recommendation & Path Generation System

---

## 1. 📖 Project Title & Overview
### **Project Name:** RecMind
**Problem Statement:** In the modern digital era, learners face an overwhelming abundance of online educational resources. Navigating through YouTube tutorials, GitHub repositories, and articles to find high-quality, relevant, and sequentially logical content is a time-consuming challenge. Standard search engines lack personalization and most platforms don't understand the semantic context of a user's learning journey.
**Motivation:** To create an educational ecosystem that eliminates decision fatigue by intelligently suggesting the right course or tutorial at the right time.
**Real-World Relevance:** Self-taught developers, university students, and up-skilling professionals often drop out of courses due to unstructured learning patterns. RecMind provides guided, coherent paths mimicking professional curricula.
**Objectives:** 
- To aggregate high-quality technical content across domains.
- To implement a hybrid recommendation engine utilizing semantic vector search and collaborative filtering.
- To dynamically generate personalized learning roadmaps using Large Language Models (LLMs).
- To introduce gamification to boost user engagement and retention.

---

## 2. 🧠 Abstract (For Synopsis)
As the volume of educational content online expands exponentially, learners often struggle with choice overload and unstructured study plans. **RecMind** is an advanced, microservice-based AI platform designed to revolutionize the discovery and consumption of learning materials. The system employs a state-of-the-art **Hybrid Recommendation Engine** combining dense vector semantic search (SentenceTransformers and FAISS) with Collaborative Filtering and adaptive topic-specific Machine Learning models. This ensures that users receive recommendations precisely aligned with both their intent and peer interactions.

Furthermore, RecMind utilizes Generative AI (LLaMA models via Groq API) to craft highly personalized, day-by-day learning paths based on user-provided goals and proficiency levels. The system features a modern React-based frontend providing gamified interactions where actions like completing modules yield Experience Points (XP). A Node.js API orchestrates these user interactions and securely interfaces with MongoDB. Concurrently, a heavily optimized Python FastAPI microservice manages high-dimensional vector embeddings, Parquet-cached data pipelines, and real-time inference. Validated through containerized deployments via Docker, RecMind demonstrates a highly scalable, real-time approach to democratizing structured technology education, serving as an intelligent mentor for modern self-driven learners.

---

## 3. 🚀 Features
- **Semantic Search Engine:** Matches queries mathematically to content using NLP embeddings (SentenceTransformers) rather than mere keyword filtering, providing profound semantic retrieval.
- **Hybrid Recommendations:** Combines Vector Similarity, Popularity Bias, Collaborative Filtering (CF), and Topic-specific ML models for unmatched accuracy.
- **Generative AI Learning Paths:** Automatically drafts complete syllabuses and project milestones based on learner prompts.
- **Gamification & Progression:** Users earn XP, level up, and track accomplishments through interactive dashboard visualizations.
- **Automated Data Pipeline:** Programmatic ingestion of GitHub repositories and YouTube tutorials saved to highly optimized Parquet files before vectorization.
- **Fault-Tolerant Ranking:** Seamless fallback to TF-IDF algorithms if dense FAISS indices fail or are rebuilding.
- **Scalable Microservices:** Totally decoupled architecture containerized with Docker.

---

## 4. 🏗️ System Architecture
The application runs on a decentralized microservices model, enabling independent scaling and localized fault tolerance.

### High-Level Architecture:
1. **Client Tier (Frontend):** Renders UI/UX, manages local state (Redux), and sends requests.
2. **Gateway/Business Tier (Node.js/Express):** Handles JWT auth, primary database writes, Gamification logic, and LLM prompt orchestration.
3. **AI/ML Tier (Python/FastAPI):** Exposes intensive analytical functions—FAISS vector indexing, CF matrices rendering, and dynamic model retraining.
4. **Data Tier (MongoDB & Disk Storage):** Stores relational documents (Mongo) and massive vector indices (FAISS/Parquet files).

### Step-by-step Data Flow:
1. **Data Ingestion:** Python pipeline scrapes YouTube/GitHub `=>` Stores raw data to disk `=>` Encodes via `all-MiniLM-L6-v2` `=>` Indexes to FAISS.
2. **User Query:** User requests "React Hooks" `=>` Frontend hits Node API `=>` Node proxies request to FastAPI Recommender.
3. **Scoring:** FastAPI embeds query `=>` retrieves Top $K$ from FAISS `=>` passes results through Hybrid Ranker (merging CF and Topic Models) `=>` Returns sorted JSON.
4. **LLM Generation:** User requests Path `=>` Node API contextualizes prompt with User's MongoDB history `=>` hits Groq API `=>` saves structured Curriculum JSON in Mongo `=>` returns to Frontend.

---

## 5. ⚙️ Tech Stack

**Frontend:**
- React 19, Vite, TypeScript
- Tailwind CSS 4.0, Framer Motion (Animations)
- Redux Toolkit (State), React Router DOM, xyflow/react, Recharts

**Backend:**
- Node.js, Express.js
- JSON Web Tokens (JWT), bcryptjs

**Database:**
- MongoDB 7.0 (Mongoose ODM)
- FAISS (Facebook AI Similarity Search)
- Parquet (Efficient columnar data caching)

**AI/ML:**
- Python 3.10+, FastAPI
- SentenceTransformers (`all-MiniLM-L6-v2`), scikit-learn
- Groq API (`llama-3.1-8b-instant`)

**DevOps / Deployment:**
- Docker, Docker Compose

---

## 6. 🔄 Working Flow (End-to-End)
### **The User Journey:**
1. **Onboarding:** Learner registers, generating a secure JWT and base MongoDB Profile.
2. **Exploration & Querying:** Learner inputs goals. The Frontend queries the Backend, which queries the Recommender. The Recommender mathematically calculates the most relevant external courses or repos and returns them.
3. **Interaction & Feedback Loop:** Learner "Saves" or "Completes" a module. The UI updates. Behind the scenes, the Node server updates XP profiles globally while firing an async webhook to the FastAPI service to log this `interaction_weight`.
4. **AI Mentorship:** The learner requests a specialized track. The LLM endpoint pulls the user's latest statistics, builds a 4-week timeline, and persists this journey layout to the database.
5. **Continuous Learning:** As interaction thresholds hit predefined limits (e.g., 50 new interactions), background tasks on the FastAPI server dynamically retrain topic-specific ranking models.

---

## 7. 📡 API Design
### **Node.js Gateway API:**
- `POST /api/auth/register` — Registers user, hashes password.
- `GET /api/resources?query=...` — Proxies to recommender, fetches formatted results.
- `POST /api/interactions` — Logs user interactions with content.
- `POST /api/llm/generate-path` — Generates and saves a structured study curriculum. *(Auth Token Required)*
- `GET /api/users/profile` — Retrieves XP, level, and saved items.

### **Python Recommender API:**
- `GET /recommend` & `POST /recommend` — Hybrid multi-tiered search. Params: `query`, `topic`, `limit`.
- `POST /index` — Batch vectorizes and registers new resources to FAISS.
- `POST /interaction` — Internal webhook to receive CF matrix adjustments.
- `POST /pipeline/refresh` — Triggers Parquet data pipeline and embedding regeneration.

---

## 8. 🗄️ Database Design
The system utilizes robust NoSQL (MongoDB) schemas coupled with local disk stores for heavy metrics.

**Key Collections:**
1. **User Schema:** `{ _id, username, email, password, xp, currentLevel, savedResources: [ObjectId] }`
2. **Resource Schema:** `{ _id, title, url, source, description, tags: [], metrics: { views, stars } }`
3. **Interaction Schema:** `{ user_id, resource_id, interaction_type (view/like/complete), weight }` — heavily indexed.
4. **LearningPath Schema:** `{ user_id, topic, total_duration, timeline: [ { week_no, concepts: [], tasks: [] } ] }`

**Optimizations:** Text indexing on Resource descriptors, and FAISS graph partitioning for sub-millisecond similarity checks across millions of vectors.

---

## 9. 🧩 Core Modules
- **Authentication Module:** Secure JWT lifecycle, password salting/hashing, and route guards.
- **Resource Pipeline & NLP Module:** Handles asynchronous fetching from GitHub/YT, text sanitization, TF-IDF mapping, and SentenceTransformer encodings.
- **Hybrid-Ranker Module:** A sophisticated tiered algorithm. Combines dense similarity matrices, historic User x Item collaborative filters, and popularity logarithm equations to prevent "cold-start" problems.
- **Generative Mentorship Module:** Context-injecting LLM router. Creates structured, parsable JSON curricula avoiding standard chatbot UI fatigue.
- **Gamification Engine:** Functional event listener system assigning dynamic weights (saving = 5XP, completing = 50XP).

---

## 10. 🔐 Security Implementation
- **JWT Authorization:** Standard HTTP Bearer token implementation; expiring sessions.
- **Password Security:** Server-side `bcryptjs` hashing guaranteeing irreversible credential storage.
- **CORS Protection:** Express configured to securely map precise origins.
- **Env Variable Masking:** Docker `.env` segregation protecting Groq strings, DB URIs, and GitHub/YT access schemas.
- **NoSQL Injection Defenses:** Mongoose strict typing inherently validates object layouts before injection.

---

## 11. 🐳 Deployment & Setup
### Prerequisites:
- Docker and Docker Compose installed.
- Valid API keys (GitHub, YouTube, Groq).

### Installation Steps:
1. Clone the repository: `git clone https://github.com/username/recmind.git`
2. Navigate to directories and configure parameters:
   Copy `.env.example` to `.env` in both `/backend` and `/recommender`.
3. Fill credentials:
   ```env
   # In /recommender/.env
   EMBEDDING_MODEL=all-MiniLM-L6-v2
   GITHUB_TOKEN=your_token
   ```
4. Build and run via Docker:
   `docker-compose up --build`
5. The services boot identically across operating environments:
   - Frontend: `http://localhost:5173`
   - Node API: `http://localhost:5000`
   - Python FastAPI: `http://localhost:8000`

---

## 12. 📊 Scalability & Future Scope
### Scalability:
- Because the Recommender and primary API are segregated via Docker, the heavy-computation FastAPI layer can be scaled horizontally via Kubernetes/AWS ECS with shared network storage for FAISS indices.
- Parquet storage heavily minimizes I/O bottlenecks.

### Future Improvements:
- **Streaming LLM Responses:** Implementation of Server-Sent Events (SSE) to render learning paths in real-time.
- **Audio/Video Summarization:** Linking a Whisper model to transcribe video suggestions into concise notes.
- **Graph Neural Networks:** Exploring DeepWalk or GraphSAGE to understand nuanced relationships within course prerequisites.

---

## 13. 🧪 Testing
- **Unit Testing:** Validating core Recommender logic (e.g., ensuring vector similarity distance correctly identifies "Machine Learning" as closer to "Deep Learning" than "CSS").
- **Integration Testing:** Ensuring the API gateway properly intercepts React HTTP calls and delegates them effectively.
- **Load Testing Preview:** Initial simulated load testing handles multiple simultaneous FAISS embedding triggers without system degradation.

---

## 14. 📸 Screenshots / UI Description
- **Dashboard (Home):** A beautifully modern dashboard depicting a user’s total XP, their generated learning paths, and quick metrics. Sleek sidebar navigation is provided by Lucide icons.
- **Discovery Engine:** A highly interactive search bar yielding categorized cards (GitHub/YouTube markers) with rich animations upon hover (Framer Motion).
- **Curriculum Generator Screen:** An immersive timeline UI displaying step-by-step syllabus generations returned by the LLM.

---

## 15. ⚠️ Challenges Faced
- **Challenge:** Managing multi-dimensional vector indices (FAISS) in a continuous runtime.
  - **Solution:** Migrated raw storage caching to Parquet files and implemented background scheduled tasks in FastAPI to refresh indices off the main asynchronous event loop.
- **Challenge:** Ensuring LLM outputs are always strictly parseable JSON for rendering on the React frontend.
  - **Solution:** Heavily optimized "System Prompts" combined with robust error handling and fallback Regex parsing in the Node.js backend.
- **Challenge:** Cold-Start problem in Collaborative Filtering.
  - **Solution:** Wrote a multi-tier fallback architecture (`HybridRanker`) that defaults heavily to Semantic + Popularity models until sufficient local user data points trigger collaborative relevance.

---

## 16. 📚 Conclusion
RecMind successfully bridges the gap between chaotic content aggregation and structured traditional education. By weaving semantic AI models and contextual LLM generation seamlessly together behind a gamified, ultra-modern interface, the platform presents a compelling solution to independent technology education. The system provides immediate scalable applicability while keeping academic code modularity intact.

---

## 17. 📎 References
- Reimers, N., & Gurevych, I. (2019). *Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks*. EMNLP.
- FAISS library documentation: Facebook AI Research.
- Meta LLaMA 3 documentation & Groq API developer references.
- React, Vite, and FastAPI official standard methodologies.
