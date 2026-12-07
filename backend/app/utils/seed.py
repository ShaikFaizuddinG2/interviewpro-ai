import json
from sqlalchemy.orm import Session

from app.models import QuestionBank, Student, TrainingModule, TrainingTopic

ROLE_ROADMAPS: dict[str, list[dict]] = {
    "AI/ML Engineer": [
        {
            "title": "Module 1: Python Fundamentals",
            "description": "Core Python fluency, memory model, OOP design, and resilient error handling.",
            "topics": [
                ("Python Basics", "Syntax, execution model, variables, mutability, and control flow.", 20),
                ("Data Types", "Lists, tuples, dictionaries, sets, strings, and time complexity trade-offs.", 25),
                ("Functions", "First-class functions, closures, decorators, *args/**kwargs, and generators.", 25),
                ("OOP", "Classes, inheritance, composition, dunder methods, and SOLID principles.", 30),
                ("Exception Handling", "Try/except/finally, custom exceptions, context managers, and logging.", 20),
            ],
        },
        {
            "title": "Module 2: Data Analysis",
            "description": "Vectorized computation, tabular data wrangling, and exploratory visualization.",
            "topics": [
                ("NumPy", "N-dimensional arrays, broadcasting, vectorization, and linear algebra ops.", 25),
                ("Pandas", "DataFrames, indexing, groupby aggregations, merging, and performance tips.", 30),
                ("Data Cleaning", "Missing values, outliers, encoding categoricals, and leakage prevention.", 25),
                ("Data Visualization", "Distribution plots, correlation heatmaps, and diagnostic chart selection.", 20),
            ],
        },
        {
            "title": "Module 3: Machine Learning",
            "description": "Classical ML algorithms, evaluation metrics, and generalization diagnostics.",
            "topics": [
                ("Supervised Learning", "Parametric vs non-parametric models, bias-variance decomposition.", 25),
                ("Unsupervised Learning", "K-Means, hierarchical clustering, DBSCAN, PCA, and t-SNE.", 25),
                ("Regression", "Linear, Ridge, Lasso, gradient boosting regressors, and residual analysis.", 30),
                ("Classification", "Logistic regression, decision trees, random forests, XGBoost, and SVM.", 30),
                ("Model Evaluation", "ROC-AUC, precision-recall, F1, cross-validation, and calibration.", 25),
                ("Overfitting and Underfitting", "Regularization, early stopping, learning curves, and data splits.", 25),
            ],
        },
        {
            "title": "Module 4: Deep Learning",
            "description": "Neural architectures, optimization dynamics, computer vision, and sequence models.",
            "topics": [
                ("Neural Networks", "Perceptrons, MLPs, forward pass, loss landscapes, and initialization.", 30),
                ("Activation Functions", "ReLU, GELU, Sigmoid, Tanh, Softmax, and dying ReLU mitigation.", 20),
                ("Backpropagation", "Chain rule, automatic differentiation, vanishing/exploding gradients.", 30),
                ("CNN", "Convolutions, stride, padding, pooling, ResNet skip connections.", 30),
                ("RNN", "Sequential hidden states, BPTT, LSTM, GRU, and attention foundations.", 30),
            ],
        },
        {
            "title": "Module 5: Interview Preparation",
            "description": "End-to-end interview readiness across technical, project, scenario, and HR rounds.",
            "topics": [
                ("Technical Questions", "Rapid-fire ML theory, math derivations, and system design trade-offs.", 25),
                ("Project-Based Questions", "Defending dataset choices, pipelines, baselines, and deployment metrics.", 25),
                ("Scenario-Based Questions", "Handling class imbalance, concept drift, and latency constraints.", 25),
                ("HR Questions", "Ownership stories, teamwork, conflict resolution, and career motivation.", 20),
            ],
        },
    ],
    "Python Developer": [
        {
            "title": "Module 1: Core Python & Internals",
            "description": "Deep understanding of CPython, memory management, and idiomatic patterns.",
            "topics": [
                ("Data Structures & Comprehensions", "Lists, dicts, sets, collections module, and comprehensions.", 25),
                ("Iterators, Generators & Decorators", "Lazy evaluation, yield, functools.wraps, and closures.", 25),
                ("OOP & Metaclasses", "Dunder protocols, dataclasses, ABCs, and descriptors.", 30),
                ("Concurrency & AsyncIO", "GIL, threading, multiprocessing, and asyncio event loops.", 30),
            ],
        },
        {
            "title": "Module 2: Backend & API Engineering",
            "description": "Production web APIs, persistence, caching, and testing in Python.",
            "topics": [
                ("FastAPI & Pydantic", "Dependency injection, async endpoints, and schema validation.", 25),
                ("SQLAlchemy & Databases", "ORM sessions, N+1 query prevention, migrations, and indexing.", 30),
                ("Testing with Pytest", "Fixtures, parametrization, mocking, and coverage strategies.", 25),
                ("REST Security & Auth", "JWT, OAuth2, rate limiting, and input sanitization.", 25),
            ],
        },
        {
            "title": "Module 3: System Design & Interviews",
            "description": "Architecture, debugging, and behavioral interview mastery.",
            "topics": [
                ("Caching & Task Queues", "Redis caching patterns, Celery/RQ background workers.", 25),
                ("Python Coding Patterns", "Two pointers, sliding window, recursion, and hash maps in Python.", 30),
                ("HR & Behavioral Readiness", "STAR method storytelling and engineering trade-off explanations.", 20),
            ],
        },
    ],
    "Data Analyst": [
        {
            "title": "Module 1: SQL & Relational Modeling",
            "description": "Analytical querying, window functions, and schema comprehension.",
            "topics": [
                ("SQL Joins & Aggregations", "INNER/LEFT/FULL joins, GROUP BY, HAVING, and NULL semantics.", 25),
                ("Window Functions & CTEs", "ROW_NUMBER, RANK, LAG/LEAD, running totals, and recursive CTEs.", 30),
                ("Query Optimization", "Indexes, execution plans, partitioning, and avoiding full scans.", 25),
            ],
        },
        {
            "title": "Module 2: Python, Excel & Statistics",
            "description": "Statistical inference, A/B testing, and Pandas analytics.",
            "topics": [
                ("Descriptive & Inferential Stats", "Mean vs median, variance, confidence intervals, p-values.", 25),
                ("A/B Testing & Hypothesis Design", "Sample size, statistical power, type I/II errors, and novelty bias.", 30),
                ("Pandas for Business Analytics", "Cohort retention, funnel conversion, and time-series resampling.", 25),
            ],
        },
        {
            "title": "Module 3: BI Storytelling & Case Rounds",
            "description": "KPI frameworks, dashboards, and executive stakeholder communication.",
            "topics": [
                ("KPI Design & North Star Metrics", "Leading vs lagging indicators, guardrail metrics, and metric trees.", 25),
                ("Root Cause Analysis Cases", "Structured diagnosis of sudden drops in conversion or engagement.", 25),
                ("Behavioral & Stakeholder Rounds", "Translating ambiguous business requests into clear analyses.", 20),
            ],
        },
    ],
    "Full Stack Developer": [
        {
            "title": "Module 1: Frontend Architecture",
            "description": "Modern React, TypeScript, state management, and web performance.",
            "topics": [
                ("TypeScript & React Core", "Hooks lifecycle, rendering optimization, generics, and type narrowing.", 30),
                ("State Management & Routing", "Server vs client state, React Router, caching, and optimistic UI.", 25),
                ("Web Performance & Accessibility", "Core Web Vitals, bundle splitting, semantic HTML, and ARIA.", 25),
            ],
        },
        {
            "title": "Module 2: Backend & Persistence",
            "description": "APIs, relational/NoSQL storage, authentication, and reliability.",
            "topics": [
                ("API Design & Contracts", "REST conventions, pagination, idempotency, and error handling.", 25),
                ("Database Modeling & Transactions", "ACID properties, indexing, joins, and schema evolution.", 30),
                ("Authentication & Security", "CORS, CSRF, XSS prevention, password hashing, and RBAC.", 25),
            ],
        },
        {
            "title": "Module 3: Full-Stack System Design",
            "description": "Scaling web applications and defending architectural decisions.",
            "topics": [
                ("Caching, CDNs & Queues", "Edge caching, Redis, async background jobs, and rate limiting.", 30),
                ("Project Deep-Dive Questions", "Explaining end-to-end architecture, bottlenecks, and trade-offs.", 25),
            ],
        },
    ],
    "Software Developer": [
        {
            "title": "Module 1: Data Structures & Algorithms",
            "description": "Problem-solving foundations for coding interviews.",
            "topics": [
                ("Arrays, Strings & Hashing", "Two pointers, prefix sums, sliding window, and hash maps.", 30),
                ("Trees, Graphs & Traversals", "BFS, DFS, shortest paths, topological sort, and BSTs.", 35),
                ("Dynamic Programming & Greedy", "Memoization, tabulation, state transitions, and interval scheduling.", 35),
            ],
        },
        {
            "title": "Module 2: Core CS Fundamentals",
            "description": "Operating systems, networks, and database internals.",
            "topics": [
                ("Operating Systems", "Processes vs threads, deadlocks, virtual memory, and scheduling.", 25),
                ("Computer Networks", "TCP/UDP, HTTP/HTTPS, DNS, TLS handshake, and load balancing.", 25),
                ("DBMS & Concurrency", "Normalization, B-trees, locking, MVCC, and isolation levels.", 25),
            ],
        },
        {
            "title": "Module 3: System Design & Behavioral",
            "description": "Object-oriented design, scalable systems, and engineering leadership.",
            "topics": [
                ("Low-Level & OOP Design", "Design patterns, UML thinking, clean interfaces, and extensibility.", 30),
                ("Behavioral & STAR Framework", "Communicating impact, ownership, and debugging stories.", 20),
            ],
        },
    ],
    "Java Developer": [
        {
            "title": "Module 1: Core Java & JVM",
            "description": "JVM internals, memory management, collections, and modern Java.",
            "topics": [
                ("JVM, Heap & Garbage Collection", "Classloaders, G1GC, stack vs heap, and memory leaks.", 25),
                ("Java Collections & Streams", "HashMap internals, ConcurrentHashMap, Streams API, and Lambdas.", 30),
                ("Multithreading & Concurrency", "ExecutorService, CompletableFuture, synchronized, volatile.", 30),
            ],
        },
        {
            "title": "Module 2: Spring Boot & Microservices",
            "description": "Enterprise Java backend development and persistence.",
            "topics": [
                ("Spring IoC & Spring Boot", "Dependency injection, bean lifecycle, auto-configuration, AOP.", 25),
                ("JPA / Hibernate", "Entity relationships, lazy vs eager loading, N+1 problem, transactions.", 30),
                ("Microservices Resilience", "Circuit breakers, API gateways, distributed tracing, and REST.", 25),
            ],
        },
        {
            "title": "Module 3: Coding & Interview Readiness",
            "description": "Java coding patterns, debugging, and behavioral rounds.",
            "topics": [
                ("Java Coding Patterns", "Sorting, comparable/comparator, recursion, and string handling.", 25),
                ("Project & HR Discussion", "Defending enterprise architecture choices and team collaboration.", 20),
            ],
        },
    ],
}

SEED_QUESTIONS: list[dict] = [
    {
        "subject": "Python",
        "category": "Technical",
        "difficulty": "Medium",
        "question": "What is the Global Interpreter Lock (GIL) in CPython, and how does it affect CPU-bound vs I/O-bound workloads?",
        "short_answer": "The GIL is a mutex in CPython that allows only one thread to execute Python bytecode at a time, limiting multi-threaded CPU parallelism while still allowing concurrency for I/O-bound tasks.",
        "detailed_explanation": "CPython uses reference counting for memory management. To protect reference counts from race conditions without fine-grained locking overhead, the GIL ensures only one OS thread holds control of the Python interpreter per process. I/O-bound tasks (network calls, disk reads) release the GIL while waiting, so threading or asyncio scales well. CPU-bound tasks should use multiprocessing, C extensions (like NumPy), or separate worker processes to achieve true multi-core parallelism.",
        "interview_points": [
            "Explain why reference counting motivated the GIL.",
            "Contrast threading/asyncio (I/O-bound) vs multiprocessing (CPU-bound).",
            "Mention that libraries like NumPy release the GIL during C-level loops.",
        ],
    },
    {
        "subject": "Python",
        "category": "Technical",
        "difficulty": "Easy",
        "question": "Explain the difference between a list and a tuple in Python, including performance and use cases.",
        "short_answer": "Lists are mutable dynamic arrays suited for homogeneous collections that change; tuples are immutable sequences with lower memory overhead and can serve as dictionary keys when containing hashable elements.",
        "detailed_explanation": "Lists support in-place modification (append, pop, sort) and allocate extra buffer capacity to amortize growth. Tuples have fixed size after creation, making them slightly faster to iterate and smaller in memory. Because tuples are immutable, tuples of hashable items are hashable and valid as dict keys or set members.",
        "interview_points": [
            "Mutability vs immutability is the core semantic distinction.",
            "Hashability allows tuples as dictionary keys.",
            "Mention memory allocation and structural unpacking.",
        ],
    },
    {
        "subject": "Java",
        "category": "Technical",
        "difficulty": "Medium",
        "question": "How does HashMap work internally in Java 8+, and why were balanced trees introduced?",
        "short_answer": "HashMap stores entries in an array of buckets indexed by a spread hash; Java 8 converts linked-list buckets exceeding a threshold (8) into red-black trees to improve worst-case lookup from O(n) to O(log n).",
        "detailed_explanation": "When put(k, v) is called, HashMap computes hashCode(), applies bit-spreading to reduce collisions in lower bits, and maps it to a bucket index via (n - 1) & hash. Collisions chain nodes in the bucket. When a bucket reaches TREEIFY_THRESHOLD (8) and table capacity is at least 64, the chain converts into a red-black tree, preventing hash-collision denial-of-service degradation.",
        "interview_points": [
            "Describe hashCode(), equals(), and bucket indexing.",
            "Explain load factor (0.75) and rehashing at capacity threshold.",
            "Note O(1) average lookup and O(log n) treeified worst case.",
        ],
    },
    {
        "subject": "SQL",
        "category": "Technical",
        "difficulty": "Medium",
        "question": "What is the difference between RANK(), DENSE_RANK(), and ROW_NUMBER() in SQL window functions?",
        "short_answer": "ROW_NUMBER() assigns unique sequential integers; RANK() gives ties the same rank and skips subsequent numbers; DENSE_RANK() gives ties the same rank without gaps.",
        "detailed_explanation": "Given scores [100, 100, 90]: ROW_NUMBER() yields 1, 2, 3; RANK() yields 1, 1, 3; DENSE_RANK() yields 1, 1, 2. Use ROW_NUMBER() for deduplication or pagination, RANK() for standard competition rankings, and DENSE_RANK() when finding the top-N distinct values (such as the 2nd highest salary).",
        "interview_points": [
            "Walk through a concrete tie example like [100, 100, 90].",
            "Explain PARTITION BY vs ORDER BY inside OVER().",
            "Mention top-N per group deduplication with ROW_NUMBER().",
        ],
    },
    {
        "subject": "Data Structures and Algorithms",
        "category": "Technical",
        "difficulty": "Medium",
        "question": "When would you choose a Hash Table over a Balanced Binary Search Tree (BST), and vice versa?",
        "short_answer": "Choose a hash table for O(1) average point lookups; choose a balanced BST for ordered traversal, predecessor/successor queries, and guaranteed O(log n) worst-case bounds.",
        "detailed_explanation": "Hash tables excel when you only need exact key lookup, insertion, and deletion without ordering, offering amortized O(1) time. Balanced BSTs (like Red-Black or AVL trees) maintain keys in sorted order, enabling range queries, floor/ceiling operations, and in-order iteration while avoiding hash-resize latency spikes.",
        "interview_points": [
            "Compare average vs worst-case time complexity.",
            "Highlight range queries and sorted iteration for BSTs.",
            "Mention cache locality and memory overhead trade-offs.",
        ],
    },
    {
        "subject": "Operating Systems",
        "category": "Technical",
        "difficulty": "Medium",
        "question": "What are the four Coffman conditions required for a deadlock, and how can systems prevent or recover from deadlocks?",
        "short_answer": "Mutual exclusion, hold and wait, no preemption, and circular wait. Breaking any one condition prevents deadlocks.",
        "detailed_explanation": "Deadlock occurs when processes wait cyclically for resources held by one another. Systems prevent deadlocks by enforcing global lock ordering (breaking circular wait) or requiring all locks upfront (breaking hold and wait). Detection algorithms build wait-for graphs and break cycles via process termination or resource preemption.",
        "interview_points": [
            "Name all four Coffman conditions clearly.",
            "Give lock-ordering as the most practical prevention strategy in software.",
            "Distinguish deadlock prevention, avoidance (Banker's algorithm), and detection.",
        ],
    },
    {
        "subject": "Computer Networks",
        "category": "Technical",
        "difficulty": "Easy",
        "question": "Walk through what happens during a TLS handshake when a browser connects to an HTTPS server.",
        "short_answer": "The client and server negotiate TLS version and cipher suites, the server sends its X.509 certificate for verification, and both derive shared symmetric session keys via ephemeral key exchange.",
        "detailed_explanation": "After the TCP 3-way handshake, the client sends ClientHello (supported TLS versions, cipher suites, key share). The server responds with ServerHello, its digital certificate chain, and its key share. The client validates the certificate against trusted Certificate Authorities, and both parties compute the same symmetric session key using ECDHE (providing forward secrecy) to encrypt subsequent HTTP traffic.",
        "interview_points": [
            "Distinguish asymmetric auth/key-exchange from symmetric bulk encryption.",
            "Mention certificate authority validation and SNI.",
            "Note that TLS 1.3 reduces the handshake to 1-RTT.",
        ],
    },
    {
        "subject": "Database Management Systems",
        "category": "Technical",
        "difficulty": "Hard",
        "question": "Explain ACID properties and how MVCC (Multi-Version Concurrency Control) avoids read-write blocking.",
        "short_answer": "ACID stands for Atomicity, Consistency, Isolation, Durability. MVCC keeps row snapshots so readers see a consistent version without blocking concurrent writers.",
        "detailed_explanation": "In traditional locking, shared read locks block exclusive write locks and vice versa. MVCC (used by PostgreSQL and InnoDB) tags row versions with transaction IDs. A transaction reads the newest committed version visible as of its snapshot timestamp, allowing high read concurrency while writers append new versions.",
        "interview_points": [
            "Define each letter of ACID concisely.",
            "Contrast pessimistic 2PL locking with MVCC snapshots.",
            "Mention vacuuming/garbage collection of obsolete row versions.",
        ],
    },
    {
        "subject": "Machine Learning",
        "category": "Technical",
        "difficulty": "Medium",
        "question": "Why is accuracy misleading on imbalanced classification datasets, and which metrics should you use instead?",
        "short_answer": "With heavy class imbalance, predicting only the majority class yields high accuracy while missing the minority class entirely; Precision-Recall AUC, F1-score, and cost-weighted metrics are far more informative.",
        "detailed_explanation": "If 99% of transactions are legitimate and 1% are fraud, a trivial classifier predicting 'legitimate' achieves 99% accuracy with 0% fraud recall. Precision measures false-alarm control, Recall measures minority capture, and PR-AUC evaluates ranking quality across thresholds without being inflated by true negatives like ROC-AUC can be.",
        "interview_points": [
            "Provide a concrete 99:1 imbalance example.",
            "Compare ROC-AUC vs PR-AUC under severe imbalance.",
            "Mention threshold tuning, class weights, and stratified CV.",
        ],
    },
    {
        "subject": "Deep Learning",
        "category": "Technical",
        "difficulty": "Medium",
        "question": "What causes vanishing gradients in deep networks, and what architectural techniques solve it?",
        "short_answer": "Repeatedly multiplying derivatives smaller than 1 during backpropagation shrinks early-layer gradients exponentially; ReLU activations, residual skip connections, normalization, and careful initialization mitigate it.",
        "detailed_explanation": "Sigmoid and tanh saturate at extremes where derivatives approach zero. Across many layers, the chain rule multiplies these small Jacobians, starving early layers of learning signal. ReLU maintains derivative 1 for positive inputs, He/Xavier initialization preserves activation variance, LayerNorm/BatchNorm stabilizes distributions, and ResNet skip connections create direct gradient highways.",
        "interview_points": [
            "Connect the chain rule to saturating activation derivatives.",
            "Explain how ResNet skip connections preserve gradient flow.",
            "Mention LSTM/GRU gating for sequence models.",
        ],
    },
    {
        "subject": "Artificial Intelligence",
        "category": "Scenario-Based",
        "difficulty": "Medium",
        "question": "How would you reduce hallucinations in an enterprise RAG (Retrieval-Augmented Generation) question-answering system?",
        "short_answer": "Improve retrieval precision via hybrid search and reranking, enforce strict prompt grounding with inline citations, and add refusal thresholds or verification checks when context is insufficient.",
        "detailed_explanation": "Hallucinations in RAG often stem from poor chunking, missing relevant context, or uncalibrated generation. Solutions include semantic + BM25 hybrid retrieval, cross-encoder reranking, metadata filtering, instructing the model to answer strictly from retrieved passages and say 'I don't know' when evidence is absent, and running automated faithfulness checks.",
        "interview_points": [
            "Separate retrieval failures from generation failures.",
            "Mention hybrid search, reranking, and chunking strategy.",
            "Discuss evaluation metrics like faithfulness and context recall.",
        ],
    },
    {
        "subject": "Data Analytics",
        "category": "Scenario-Based",
        "difficulty": "Medium",
        "question": "Daily active users dropped by 15% yesterday. How do you systematically diagnose the root cause?",
        "short_answer": "Verify data pipeline/logging integrity first, segment the drop by platform, geography, and user cohort, check recent releases or external events, and inspect funnel conversion steps.",
        "detailed_explanation": "Start by ruling out telemetry bugs or delayed ETL jobs. Next, slice DAU across iOS/Android/Web, region, acquisition channel, and new vs returning users to isolate where the drop occurs. Correlate timestamps with recent code deployments, outages, or seasonality/holidays, then quantify the impact on downstream revenue or retention.",
        "interview_points": [
            "Always validate data integrity before assuming a product issue.",
            "Use structured segmentation (dimension slicing).",
            "Distinguish internal changes (bugs/releases) from external factors.",
        ],
    },
    {
        "subject": "Web Development",
        "category": "Technical",
        "difficulty": "Medium",
        "question": "Explain Cross-Site Scripting (XSS) and Cross-Site Request Forgery (CSRF), and how modern web apps defend against both.",
        "short_answer": "XSS injects malicious scripts into trusted pages (defended via auto-escaping and CSP); CSRF tricks an authenticated browser into issuing unwanted requests (defended via SameSite cookies and anti-CSRF tokens).",
        "detailed_explanation": "XSS executes attacker JavaScript in the victim's origin, allowing token or DOM theft. Frameworks like React escape text bindings by default; avoid raw HTML injection and enforce a strict Content Security Policy. CSRF exploits automatic cookie attachment; defenses include SameSite=Lax/Strict cookies, CSRF synchronizer tokens, and verifying Origin/Referer headers on state-changing requests.",
        "interview_points": [
            "Contrast attacker script execution (XSS) vs forged cross-origin requests (CSRF).",
            "Mention escaping, avoiding dangerouslySetInnerHTML, and CSP for XSS.",
            "Mention SameSite cookies and custom tokens/Origin checks for CSRF.",
        ],
    },
    {
        "subject": "Machine Learning",
        "category": "Project-Based",
        "difficulty": "Medium",
        "question": "Describe an ML or software project you built: why did you choose your baseline model, and how did you measure improvement?",
        "short_answer": "Start with a fast, interpretable baseline (like logistic regression or rule heuristics) using the same validation split, then quantify gains from more complex models against latency and maintenance cost.",
        "detailed_explanation": "Interviewers look for engineering discipline rather than hype. A strong answer states the problem, target metric aligned with business impact, leakage-free train/validation/test split, simple baseline performance, error analysis on failure cases, and why the final architecture earned its added complexity.",
        "interview_points": [
            "Always frame your project around problem -> baseline -> iteration -> measurable outcome.",
            "Highlight how you prevented data leakage.",
            "Discuss trade-offs like inference latency or memory footprint.",
        ],
    },
    {
        "subject": "Python",
        "category": "Behavioral",
        "difficulty": "Easy",
        "question": "Tell me about a challenging bug you debugged. How did you isolate the root cause and prevent it from recurring?",
        "short_answer": "Use the STAR method: describe the Situation and Symptom, the systematic hypothesis testing and Task, the Action you took to fix it, and the automated test or monitoring Result.",
        "detailed_explanation": "Focus on concrete diagnostic steps: reproducing reliably, narrowing scope via logs/bisect/minimal reproducer, verifying assumptions rather than guessing, fixing the root cause cleanly, and adding regression tests or alerts so the failure class cannot silently return.",
        "interview_points": [
            "Keep Situation brief and spend 60% of the answer on Action and Result.",
            "Show systematic debugging rather than trial-and-error.",
            "Always end with a lasting preventative safeguard (tests, validation, monitoring).",
        ],
    },
    {
        "subject": "Software Architecture",
        "category": "HR",
        "difficulty": "Easy",
        "question": "How do you prioritize competing deadlines when working on multiple tasks or projects simultaneously?",
        "short_answer": "Assess impact, urgency, and dependencies first, communicate trade-offs transparently with stakeholders early, and focus on delivering highest-value milestones incrementally.",
        "detailed_explanation": "Effective engineers avoid silent overload. Explain how you clarify business priorities, break work into small deliverables, identify blockers early, and proactively align with teammates or managers when scope vs timeline needs adjustment.",
        "interview_points": [
            "Emphasize clarity, impact assessment, and early communication.",
            "Give a real academic, internship, or team project example.",
        ],
    },
]


def seed_initial_data(db: Session) -> None:
    # 1. Default Student profile
    student = db.query(Student).first()
    if not student:
        student = Student(
            name="Alex Rivera",
            email="alex.rivera@university.edu",
            target_role="AI/ML Engineer",
            experience_level="Fresher",
            preferred_difficulty="Medium",
            daily_goal_minutes=45,
            learning_style="Hands-on & Code Examples",
        )
        db.add(student)
        db.flush()

    # 2. Training Modules & Topics
    if db.query(TrainingModule).count() == 0:
        for role, modules in ROLE_ROADMAPS.items():
            for mod_idx, mod_data in enumerate(modules, start=1):
                module = TrainingModule(
                    role=role,
                    title=mod_data["title"],
                    description=mod_data["description"],
                    order_index=mod_idx,
                )
                db.add(module)
                db.flush()

                for topic_idx, (title, summary, mins) in enumerate(mod_data["topics"], start=1):
                    topic = TrainingTopic(
                        module_id=module.id,
                        title=title,
                        summary=summary,
                        order_index=topic_idx,
                        estimated_minutes=mins,
                        is_ai_generated=False,
                    )
                    db.add(topic)

    # 3. Question Bank
    if db.query(QuestionBank).count() == 0:
        for q in SEED_QUESTIONS:
            subject = q["subject"] if q["subject"] != "Software Architecture" else "Data Structures and Algorithms"
            qb = QuestionBank(
                subject=subject,
                category=q["category"],
                difficulty=q["difficulty"],
                question=q["question"],
                short_answer=q["short_answer"],
                detailed_explanation=q["detailed_explanation"],
                interview_points_json=json.dumps(q["interview_points"]),
                is_ai_generated=False,
                is_completed=False,
            )
            db.add(qb)

    db.commit()
