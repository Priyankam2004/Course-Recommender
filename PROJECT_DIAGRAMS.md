# RecMind: System Diagram & Architecture Documentation

This document provides a comprehensive visual and architectural breakdown of the RecMind platform. These diagrams are written in **Mermaid.js** format. Many modern Markdown viewers, including GitHub and VS Code, will automatically render these diagrams.

---

## 1. 🏗️ System Architecture Diagram

This diagram visualizes the Microservices layout, demonstrating how the Frontend Client interacts with the Node.js API Gateway, which in turn orchestrates requests to the heavy-lifting FastAPI Recommender Service, MongoDB databases, and external AI models.

```mermaid
graph TD
    %% Define styles
    classDef client fill:#3498db,stroke:#2980b9,stroke-width:2px,color:#fff;
    classDef node fill:#2ecc71,stroke:#27ae60,stroke-width:2px,color:#fff;
    classDef python fill:#f1c40f,stroke:#f39c12,stroke-width:2px,color:#000;
    classDef db fill:#e74c3c,stroke:#c0392b,stroke-width:2px,color:#fff;
    classDef external fill:#9b59b6,stroke:#8e44ad,stroke-width:2px,color:#fff;

    client(Frontend Client: React, Vite, Tailwind CSS)
    
    subgraph Backend Gateways
        nodeAPI(Backend API: Node.js, Express)
    end
    
    subgraph Core AI Microservices
        pythonAPI(Recommender API: FastAPI, SentenceTransformers)
        cronJob(Data Pipeline / Offline Training)
    end
    
    subgraph Data Stores
        mongoDb[(MongoDB: Primary Storage)]
        faiss[(FAISS: Vector Database)]
        parquet[(Parquet / Disk Storage)]
    end
    
    subgraph External Services
        llmAPI[LLM Service: Groq API / LLaMA]
        youtubeAPI[YouTube Data API]
        githubAPI[GitHub API]
    end
    
    client -- "HTTP/REST User Requests" --> nodeAPI
    
    nodeAPI -- "Proxy Semantic/Hybrid Searches" --> pythonAPI
    nodeAPI -- "Automated Curriculum Prompt" --> llmAPI
    nodeAPI -- "Read/Write Users Profiles & Interactions" --> mongoDb
    
    pythonAPI -- "Semantic Text Search (Cos Similarity)" --> faiss
    pythonAPI -- "Fetch historic matrix data" --> mongoDb
    pythonAPI -- "Read/Write Embeddings" --> parquet
    
    cronJob -- "Scrape new tutorials" --> youtubeAPI
    cronJob -- "Scrape new repositories" --> githubAPI
    cronJob -- "Clean, Encode & Index data" --> faiss
    cronJob -- "Store Metadata" --> mongoDb

    class client client;
    class nodeAPI node;
    class pythonAPI,cronJob python;
    class mongoDb,faiss,parquet db;
    class llmAPI,youtubeAPI,githubAPI external;
```

---

## 2. 🔄 Data Flow Diagram (DFD Level 1)

This visualizes the end-to-end data processing flow, showcasing the movement of data between user inputs, programmatic processing steps, local datastores, and external APIs.

```mermaid
flowchart TD
    classDef process fill:#f39c12,stroke:#e67e22,stroke-width:2px,color:#fff;
    classDef datastore fill:#2980b9,stroke:#2471a3,stroke-width:2px,color:#fff;
    classDef external fill:#2ecc71,stroke:#27ae60,stroke-width:2px,color:#fff;

    U(User) 
    
    P1((1. Authenticate & Manage Profile))
    P2((2. Aggregate External Resources))
    P3((3. Generate Recommendation))
    P4((4. Interaction & Gamification Tracking))
    P5((5. Generate Learning Path))

    D1[(D1: MongoDB User DB)]
    D2[(D2: MongoDB Resources DB)]
    D3[(D3: Disk Interaction Matrix)]
    D4[(D4: FAISS Vector Space)]
    D5[(D5: MongoDB Learning Paths)]

    Ext1[YouTube / GitHub REST APIs]
    Ext2[Groq / LLaMA LLM]

    U -->|Login / Sign Up Credentials| P1
    P1 <-->|Read/Write Auth Details| D1
    
    Ext1 -->|Fetch Raw JSON Content| P2
    P2 -->|Indexed Documents & Metrics| D2
    P2 -->|Dense Embedded Dimensional Vectors| D4
    
    U -->|Search Query / Topic Choice| P3
    P3 -->|Calculate Vector Similarity| D4
    P3 -->|Fetch Collaborative Weights| D3
    P3 -->|Fetch User Preference History| D1
    P3 -->|Return Sorted Recommended Results| U

    U -->|View, Save, or Complete Resource| P4
    P4 -->|Asynchronously Update Weights| D3
    P4 -->|Grant User XP / Increment Level| D1

    U -->|Provide Specific Goal & Duration Prompt| P5
    P5 -->|Inject Context & Prompt Engineering| Ext2
    Ext2 -->|Return Strict Curriculum JSON| P5
    P5 -->|Persist Sub-modules| D5
    P5 -->|Render Curriculum UI| U
```

---

## 3. 🎯 User Flow / Journey Diagram

Visualizes the step-by-step navigation possibilities a learner faces when exploring the RecMind platform.

```mermaid
stateDiagram-v2
    [*] --> LandingPage
    LandingPage --> LoginPage: Login Request
    LandingPage --> RegistrationPage: Sign Up Request
    
    RegistrationPage --> Onboarding: New User
    LoginPage --> Dashboard: Auth Success
    Onboarding --> Dashboard: Interests Selected
    
    Dashboard --> SearchResources: User initiates topic search
    Dashboard --> GeneratePath: User requests AI Syllabus
    Dashboard --> ViewProfile: User checks XP/Levels
    
    SearchResources --> ViewResourceDetails: Clicks a recommended card
    ViewResourceDetails --> InteractAction: Clicks Save / View URL / Complete
    InteractAction --> Dashboard: Reward Granted (XP)
    
    GeneratePath --> WaitForLLM: Node.js sends prompt to Groq
    WaitForLLM --> StudyCurriculumViewer: Screen renders JSON Timeline tree
    StudyCurriculumViewer --> InteractAction: User marks a path milestone complete
    
    ViewProfile --> [*]: Logout
```

---

## 4. 🗄️ Entity-Relationship (ER) Diagram

Represents the core data architecture and object modeling within MongoDB. While MongoDB is a NoSQL schema, this conceptual diagram highlights the relational parity applied within Mongoose ODM schemas.

```mermaid
erDiagram
    USER ||--o{ INTERACTION : "performs"
    USER ||--o{ LEARNING_PATH : "requests & owns"
    USER ||--o{ RESOURCE : "saves/bookmarks"
    
    RESOURCE ||--o{ INTERACTION : "receives"
    
    LEARNING_PATH ||--o{ WEEK : "contains"
    WEEK ||--o{ TASK : "contains"
    
    USER {
        ObjectId _id PK
        string username
        string email
        string passwordHash
        int xp
        int currentLevel
    }
    
    RESOURCE {
        ObjectId _id PK
        string title
        string url
        string source "YouTube or GitHub"
        string topic
        string description
        int viewCount
        int starCount
    }
    
    INTERACTION {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId resourceId FK
        string interactionType "view/like/complete"
        float weight
        date interactedAt
    }
    
    LEARNING_PATH {
        ObjectId _id PK
        ObjectId userId FK
        string topic
        string overallGoal
        string totalDuration
    }
    
    WEEK {
        int weekNumber
        string mainObjective
    }
    
    TASK {
        string conceptDescription
        string resourceLinkUrl
        boolean isCompleted
    }
```
