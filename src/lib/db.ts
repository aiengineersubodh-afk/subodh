import fs from "fs";
import path from "path";
import crypto from "crypto";
import {
  AcademicDomain,
  AccountRole,
  ActivityLog,
  AdminRoleRecord,
  Announcement,
  ApplicationStatus,
  CareerListing,
  ContactMessage,
  DatabaseStore,
  EnrichedApplication,
  EnrichedInternship,
  EnrichedScholar,
  Internship,
  InternshipApplication,
  NotificationItem,
  PhdScholarProfile,
  Profile,
  Publication,
  ResearchProject,
  SavedScholar,
  ScholarContactRequest,
  Specialization,
  StudentProfile,
  StudentProject,
  SubscriptionPlan,
  SubscriptionTransaction,
  Testimonial,
  UserSubscription,
  WebsiteSettings,
  ResearcherVerificationRequest,
  ResearchPassport,
  ProjectMilestone,
  SavedOpportunity,
  Institution,
  InstitutionMember,
  PartnershipEnquiry,
  KnowledgeCategory,
  KnowledgeArticle,
  PlatformReport,
  SuccessStory,
} from "@/types/database";
import { ensureAdminBootstrapped } from "@/lib/admin-bootstrap";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "starsky-db.json");

export function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(`starsky_salt_${password}`).digest("hex");
}

function createInitialSeed(): DatabaseStore {
  const now = new Date().toISOString();

  const domains: AcademicDomain[] = [
    {
      id: "dom-engineering",
      name: "Engineering",
      slug: "engineering",
      description:
        "Computing, artificial intelligence, electronics, robotics, mechanical systems, and sustainable infrastructure.",
      icon_name: "Cpu",
      image_url:
        "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=900&q=80",
      display_order: 1,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "dom-medical",
      name: "Medical and Healthcare",
      slug: "medical-and-healthcare",
      description:
        "Clinical research, pharmacology, neuroscience, medical imaging, bioinformatics, and public health initiatives.",
      icon_name: "Stethoscope",
      image_url:
        "https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=900&q=80",
      display_order: 2,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "dom-science",
      name: "Science",
      slug: "science",
      description:
        "Fundamental and applied research in physics, chemistry, mathematics, biological sciences, statistics, and ecology.",
      icon_name: "Atom",
      image_url:
        "https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=900&q=80",
      display_order: 3,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "dom-management",
      name: "Management",
      slug: "management",
      description:
        "Organizational strategy, quantitative finance, marketing science, operations research, and business analytics.",
      icon_name: "Briefcase",
      image_url:
        "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=80",
      display_order: 4,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "dom-commerce",
      name: "Commerce",
      slug: "commerce",
      description:
        "Economic policy, corporate governance, international trade, taxation systems, and financial auditing.",
      icon_name: "TrendingUp",
      image_url:
        "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80",
      display_order: 5,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "dom-arts",
      name: "Arts and Humanities",
      slug: "arts-and-humanities",
      description:
        "Cognitive psychology, computational linguistics, sociology, public policy, literature, and cultural heritage.",
      icon_name: "BookOpen",
      image_url:
        "https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&w=900&q=80",
      display_order: 6,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "dom-law",
      name: "Law",
      slug: "law",
      description:
        "Constitutional jurisprudence, intellectual property, technology & cyber law, corporate law, and human rights.",
      icon_name: "Scale",
      image_url:
        "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=900&q=80",
      display_order: 7,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "dom-agriculture",
      name: "Agriculture",
      slug: "agriculture",
      description:
        "Agronomy, precision agriculture, plant genetics, soil science, sustainable food systems, and agricultural economics.",
      icon_name: "Sprout",
      image_url:
        "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=900&q=80",
      display_order: 8,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "dom-interdisciplinary",
      name: "Interdisciplinary Research",
      slug: "interdisciplinary-research",
      description:
        "Cross-domain inquiries spanning climate tech, computational social science, neuro-AI, and quantum computing.",
      icon_name: "Network",
      image_url:
        "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=900&q=80",
      display_order: 9,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
  ];

  const rawSpecializations: Array<{ domain_id: string; items: string[] }> = [
    {
      domain_id: "dom-engineering",
      items: [
        "Computer Science Engineering",
        "Artificial Intelligence and Machine Learning",
        "Data Science",
        "Cybersecurity",
        "Electronics and Communication",
        "Electrical Engineering",
        "Mechanical Engineering",
        "Civil Engineering",
        "Chemical Engineering",
        "Biotechnology",
        "Information Technology",
        "Robotics and Automation",
      ],
    },
    {
      domain_id: "dom-medical",
      items: [
        "General Medicine",
        "Surgery",
        "Pharmacology",
        "Microbiology",
        "Biotechnology",
        "Neuroscience",
        "Public Health",
        "Medical Imaging",
        "Bioinformatics",
      ],
    },
    {
      domain_id: "dom-science",
      items: [
        "Physics",
        "Chemistry",
        "Mathematics",
        "Biology",
        "Statistics",
        "Environmental Science",
      ],
    },
    {
      domain_id: "dom-management",
      items: [
        "Finance",
        "Marketing",
        "Human Resource Management",
        "Operations",
        "Business Analytics",
      ],
    },
    {
      domain_id: "dom-commerce",
      items: [
        "Accounting and Auditing",
        "International Trade",
        "Econometrics",
        "Corporate Governance",
        "Banking and FinTech",
      ],
    },
    {
      domain_id: "dom-arts",
      items: [
        "Cognitive Psychology",
        "Computational Linguistics",
        "Sociology and Development",
        "Public Policy",
        "Modern History and Archives",
      ],
    },
    {
      domain_id: "dom-law",
      items: [
        "Intellectual Property Law",
        "Cyber and Technology Law",
        "Constitutional Law",
        "Environmental Law",
        "International Arbitration",
      ],
    },
    {
      domain_id: "dom-agriculture",
      items: [
        "Precision Agronomy",
        "Plant Breeding and Genetics",
        "Soil and Water Engineering",
        "Horticulture Science",
        "Agricultural Economics",
      ],
    },
    {
      domain_id: "dom-interdisciplinary",
      items: [
        "Climate Systems and Sustainability",
        "Quantum Information Science",
        "Computational Social Science",
        "Biomedical Engineering Systems",
        "AI Ethics and Governance",
      ],
    },
  ];

  const specializations: Specialization[] = [];
  for (const group of rawSpecializations) {
    group.items.forEach((name, idx) => {
      const slug = `${group.domain_id.replace("dom-", "")}-${name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")}`;
      specializations.push({
        id: `spec-${slug}`,
        domain_id: group.domain_id,
        name,
        slug,
        description: `Focused research programs, publications, and academic mentorship in ${name}.`,
        display_order: idx + 1,
        is_active: true,
        created_at: now,
        updated_at: now,
      });
    });
  }

  // Profiles: 1 Admin, 5 PhD Scholars, 2 Students
  const profiles: Profile[] = [
    {
      id: "usr-admin-1",
      email: "admin@starsky.edu",
      password_hash: hashPassword("Admin@2026"),
      full_name: "Dr. Vikramaditya Sen",
      avatar_url:
        "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80",
      phone: "+91 98450 11223",
      gender: "Male",
      country: "India",
      state: "Karnataka",
      city: "Bengaluru",
      role: "admin",
      status: "active",
      email_verified: true,
      onboarding_completed: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "usr-scholar-1",
      email: "ananya.raghavan@iisc.ac.in",
      password_hash: hashPassword("Scholar@2026"),
      full_name: "Ananya Raghavan",
      avatar_url:
        "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=500&q=80",
      phone: "+91 98801 44510",
      gender: "Female",
      country: "India",
      state: "Karnataka",
      city: "Bengaluru",
      role: "scholar",
      status: "active",
      email_verified: true,
      onboarding_completed: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "usr-scholar-2",
      email: "rohan.deshmukh@iitb.ac.in",
      password_hash: hashPassword("Scholar@2026"),
      full_name: "Rohan Deshmukh",
      avatar_url:
        "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=500&q=80",
      phone: "+91 98201 77890",
      gender: "Male",
      country: "India",
      state: "Maharashtra",
      city: "Mumbai",
      role: "scholar",
      status: "active",
      email_verified: true,
      onboarding_completed: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "usr-scholar-3",
      email: "meera.krishnan@aiims.edu",
      password_hash: hashPassword("Scholar@2026"),
      full_name: "Dr. Meera Krishnan",
      avatar_url:
        "https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=500&q=80",
      phone: "+91 98112 33901",
      gender: "Female",
      country: "India",
      state: "Delhi",
      city: "New Delhi",
      role: "scholar",
      status: "active",
      email_verified: true,
      onboarding_completed: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "usr-scholar-4",
      email: "siddharth.verma@iima.ac.in",
      password_hash: hashPassword("Scholar@2026"),
      full_name: "Siddharth Verma",
      avatar_url:
        "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=500&q=80",
      phone: "+91 98980 65432",
      gender: "Male",
      country: "India",
      state: "Gujarat",
      city: "Ahmedabad",
      role: "scholar",
      status: "active",
      email_verified: true,
      onboarding_completed: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "usr-scholar-5",
      email: "kabir.sen@tifr.res.in",
      password_hash: hashPassword("Scholar@2026"),
      full_name: "Kabir Sen",
      avatar_url:
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=500&q=80",
      phone: "+91 98214 90811",
      gender: "Male",
      country: "India",
      state: "Maharashtra",
      city: "Mumbai",
      role: "scholar",
      status: "active",
      email_verified: true,
      onboarding_completed: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "usr-student-1",
      email: "aarav.sharma@nitk.edu.in",
      password_hash: hashPassword("Student@2026"),
      full_name: "Aarav Sharma",
      avatar_url:
        "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=500&q=80",
      phone: "+91 97400 12345",
      gender: "Male",
      country: "India",
      state: "Karnataka",
      city: "Surathkal",
      role: "student",
      status: "active",
      email_verified: true,
      onboarding_completed: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "usr-student-2",
      email: "diya.nair@vit.ac.in",
      password_hash: hashPassword("Student@2026"),
      full_name: "Diya Nair",
      avatar_url:
        "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=500&q=80",
      phone: "+91 94440 54321",
      gender: "Female",
      country: "India",
      state: "Tamil Nadu",
      city: "Vellore",
      role: "student",
      status: "active",
      email_verified: true,
      onboarding_completed: true,
      created_at: now,
      updated_at: now,
    },
  ];

  const phd_scholar_profiles: PhdScholarProfile[] = [
    {
      id: "sch-1",
      profile_id: "usr-scholar-1",
      university_institution: "Indian Institute of Science (IISc), Bengaluru",
      department: "Department of Computer Science and Automation",
      research_field: "Engineering",
      specialization: "Artificial Intelligence and Machine Learning",
      domain_id: "dom-engineering",
      specialization_id: "spec-engineering-artificial-intelligence-and-machine-learning",
      enrollment_year: 2022,
      expected_completion_year: 2027,
      current_research_topic:
        "Interpretable Multimodal Foundation Models for Low-Resource Scientific Discovery",
      biography:
        "Senior Prime Minister's Research Fellow (PMRF) at IISc Bengaluru investigating trustworthy multimodal representation learning and mechanistic interpretability. Passionate about mentoring undergraduate researchers toward top-tier publications (NeurIPS, ICML, ICLR).",
      education_summary:
        "Ph.D. Candidate in Computer Science, IISc Bengaluru (2022–Present) • M.Tech in AI, IIT Hyderabad (Gold Medalist, 2022) • B.Tech in CSE, NIT Tiruchirappalli (2020).",
      research_interests: [
        "Multimodal Deep Learning",
        "Mechanistic Interpretability",
        "Graph Neural Networks",
        "Scientific Machine Learning",
      ],
      technical_skills: ["PyTorch", "JAX", "Python", "CUDA", "Distributed Training", "LaTeX"],
      research_tools: ["Weights & Biases", "HuggingFace", "Slurm HPC", "Docker", "Overleaf"],
      certifications: [
        "Prime Minister's Research Fellowship (PMRF) Awardee",
        "NVIDIA Deep Learning Institute Certified Researcher",
      ],
      google_scholar_url: "https://scholar.google.com",
      orcid_id: "0000-0002-8491-3310",
      linkedin_url: "https://linkedin.com",
      github_url: "https://github.com",
      personal_website_url: "https://iisc.ac.in",
      internship_availability: true,
      verification_status: "approved",
      verified_by: "usr-admin-1",
      verified_at: now,
      profile_views: 428,
      is_featured: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "sch-2",
      profile_id: "usr-scholar-2",
      university_institution: "Indian Institute of Technology (IIT) Bombay",
      department: "Centre for Systems and Control Engineering",
      research_field: "Engineering",
      specialization: "Robotics and Automation",
      domain_id: "dom-engineering",
      specialization_id: "spec-engineering-robotics-and-automation",
      enrollment_year: 2021,
      expected_completion_year: 2026,
      current_research_topic:
        "Distributed Swarm Navigation and Vision-Based SLAM in GPS-Denied Environments",
      biography:
        "Doctoral Researcher at IIT Bombay working on autonomous aerial-ground robotic collectives, non-linear model predictive control, and onboard visual-inertial odometry.",
      education_summary:
        "Ph.D. in Autonomous Robotics, IIT Bombay (2021–Present) • Dual Degree (B.Tech + M.Tech) in Electrical Engineering, IIT Kharagpur (2021).",
      research_interests: [
        "Autonomous Mobile Robots",
        "Visual SLAM",
        "Nonlinear Control",
        "Multi-Agent Reinforcement Learning",
      ],
      technical_skills: ["C++", "ROS2", "Python", "OpenCV", "Eigen", "Gazebo", "Embedded Linux"],
      research_tools: ["ROS2 Humble", "Isaac Sim", "MATLAB/Simulink", "Git", "Pixhawk PX4"],
      certifications: ["IEEE RAS Best Student Paper Finalist 2025"],
      google_scholar_url: "https://scholar.google.com",
      orcid_id: "0000-0003-1920-7741",
      linkedin_url: "https://linkedin.com",
      github_url: "https://github.com",
      personal_website_url: "https://iitb.ac.in",
      internship_availability: true,
      verification_status: "approved",
      verified_by: "usr-admin-1",
      verified_at: now,
      profile_views: 315,
      is_featured: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "sch-3",
      profile_id: "usr-scholar-3",
      university_institution: "All India Institute of Medical Sciences (AIIMS), New Delhi",
      department: "Department of Biophysics & Computational Neuroimaging",
      research_field: "Medical and Healthcare",
      specialization: "Medical Imaging",
      domain_id: "dom-medical",
      specialization_id: "spec-medical-medical-imaging",
      enrollment_year: 2022,
      expected_completion_year: 2026,
      current_research_topic:
        "Early Neurodegenerative Biomarker Detection via 3D Diffusion Tensor MRI and Clinical Genomics",
      biography:
        "Clinical and computational researcher at AIIMS New Delhi combining high-resolution neuroimaging with transcriptomic markers for early-stage Alzheimer's and Parkinson's diagnostics.",
      education_summary:
        "Ph.D. Scholar in Biomedical Imaging & Neuroscience, AIIMS New Delhi • M.Sc. in Biophysics, AIIMS • B.Sc. (Hons) Life Sciences, University of Delhi.",
      research_interests: [
        "Neuroimaging (fMRI / DTI)",
        "Computational Diagnostics",
        "Clinical Biostatistics",
        "Radiomics",
      ],
      technical_skills: ["Python", "MONAI", "3D Slicer", "R", "Biostatistics", "DICOM Processing"],
      research_tools: ["FSL", "FreeSurfer", "ITK-SNAP", "REDCap", "PyTorch"],
      certifications: ["ICMR Senior Research Fellowship (SRF)", "Good Clinical Practice (GCP) Certified"],
      google_scholar_url: "https://scholar.google.com",
      orcid_id: "0000-0001-9982-4412",
      linkedin_url: "https://linkedin.com",
      github_url: "https://github.com",
      personal_website_url: "https://aiims.edu",
      internship_availability: true,
      verification_status: "approved",
      verified_by: "usr-admin-1",
      verified_at: now,
      profile_views: 289,
      is_featured: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "sch-4",
      profile_id: "usr-scholar-4",
      university_institution: "Indian Institute of Management (IIM) Ahmedabad",
      department: "Finance, Accounting & Quantitative Systems",
      research_field: "Management",
      specialization: "Business Analytics",
      domain_id: "dom-management",
      specialization_id: "spec-management-business-analytics",
      enrollment_year: 2023,
      expected_completion_year: 2027,
      current_research_topic:
        "Causal Inference and Algorithmic Pricing Dynamics in Emerging Digital Marketplaces",
      biography:
        "Doctoral Scholar at IIM Ahmedabad researching empirical industrial organization, causal machine learning, and algorithmic market design across e-commerce and fintech ecosystems.",
      education_summary:
        "Ph.D. in Management (Quantitative Systems), IIM Ahmedabad • M.Stat, Indian Statistical Institute (ISI) Kolkata.",
      research_interests: [
        "Causal Inference",
        "Econometrics",
        "Algorithmic Game Theory",
        "Supply Chain Analytics",
      ],
      technical_skills: ["R", "Stata", "Python", "SQL", "CausalML", "Panel Econometrics"],
      research_tools: ["Bloomberg Terminal", "WRDS", "PostgreSQL", "Quarto", "LaTeX"],
      certifications: ["UGC-NET JRF in Economics & Management"],
      google_scholar_url: "https://scholar.google.com",
      orcid_id: "0000-0002-5541-9012",
      linkedin_url: "https://linkedin.com",
      github_url: "https://github.com",
      personal_website_url: "https://iima.ac.in",
      internship_availability: true,
      verification_status: "approved",
      verified_by: "usr-admin-1",
      verified_at: now,
      profile_views: 204,
      is_featured: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "sch-5",
      profile_id: "usr-scholar-5",
      university_institution: "Tata Institute of Fundamental Research (TIFR), Mumbai",
      department: "Department of Condensed Matter Physics and Quantum Information",
      research_field: "Science",
      specialization: "Physics",
      domain_id: "dom-science",
      specialization_id: "spec-science-physics",
      enrollment_year: 2023,
      expected_completion_year: 2028,
      current_research_topic:
        "Decoherence Mitigation and Fault-Tolerant Gate Synthesis in Superconducting Qubit Arrays",
      biography:
        "Doctoral researcher in quantum information processing and open quantum systems at TIFR Mumbai, building numerical tensor-network simulators for NISQ hardware.",
      education_summary:
        "Integrated M.Sc.–Ph.D. in Physics, TIFR Mumbai • B.Sc. (Hons) Physics, St. Stephen's College.",
      research_interests: [
        "Quantum Error Correction",
        "Open Quantum Systems",
        "Tensor Networks",
        "Superconducting Qubits",
      ],
      technical_skills: ["Qiskit", "QuTiP", "Julia", "Python", "C++", "TensorNetwork"],
      research_tools: ["IBM Quantum Composer", "Julia ITensors", "Mathematica", "LaTeX"],
      certifications: ["CSIR-NET JRF All India Rank 14"],
      google_scholar_url: "https://scholar.google.com",
      orcid_id: "0000-0003-8821-1029",
      linkedin_url: "https://linkedin.com",
      github_url: "https://github.com",
      personal_website_url: "https://tifr.res.in",
      internship_availability: true,
      verification_status: "pending",
      profile_views: 94,
      is_featured: false,
      created_at: now,
      updated_at: now,
    },
  ];

  const publications: Publication[] = [
    {
      id: "pub-1",
      scholar_profile_id: "sch-1",
      title:
        "Sparse Concept Bottlenecks for Verifiable Multimodal Scientific Reasoning",
      journal_conference: "Advances in Neural Information Processing Systems (NeurIPS)",
      publication_year: 2025,
      doi_or_url: "https://doi.org/10.5555/neurips.2025.0192",
      co_authors: "A. Raghavan, S. Narayanan, P. Bhattacharyya",
      abstract:
        "We introduce a sparse concept-alignment architecture that improves out-of-distribution robustness on scientific benchmarks while providing human-auditable attribution traces.",
      created_at: now,
    },
    {
      id: "pub-2",
      scholar_profile_id: "sch-1",
      title:
        "Equivariant Graph Transformers for Molecular Property Prediction under Data Scarcity",
      journal_conference: "International Conference on Machine Learning (ICML)",
      publication_year: 2024,
      doi_or_url: "https://doi.org/10.5555/icml.2024.0881",
      co_authors: "A. Raghavan, K. Murthy",
      abstract:
        "Demonstrates sample-efficient 3D molecular representation learning using SE(3)-equivariant attention layers.",
      created_at: now,
    },
    {
      id: "pub-3",
      scholar_profile_id: "sch-2",
      title:
        "Decentralized Control Barrier Functions for Agile Quadrotor Swarms in Cluttered Forests",
      journal_conference: "IEEE Transactions on Robotics (T-RO)",
      publication_year: 2025,
      doi_or_url: "https://doi.org/10.1109/TRO.2025.301928",
      co_authors: "R. Deshmukh, A. Chatterjee",
      abstract:
        "Presents a real-time safety-critical control framework guaranteeing collision-free trajectories under communication delays.",
      created_at: now,
    },
    {
      id: "pub-4",
      scholar_profile_id: "sch-3",
      title:
        "Automated White Matter Tractography Segmentation with Self-Supervised 3D Vision Transformers",
      journal_conference: "Medical Image Analysis (Elsevier)",
      publication_year: 2025,
      doi_or_url: "https://doi.org/10.1016/j.media.2025.102941",
      co_authors: "M. Krishnan, R. Sharma, V. K. Singh",
      abstract:
        "Validates a clinical-grade segmentation pipeline across multi-center 3T diffusion MRI cohorts.",
      created_at: now,
    },
    {
      id: "pub-5",
      scholar_profile_id: "sch-4",
      title:
        "Double/Debiased Machine Learning for Dynamic Rebate Optimization in Two-Sided Platforms",
      journal_conference: "Management Science",
      publication_year: 2025,
      doi_or_url: "https://doi.org/10.1287/mnsc.2025.0412",
      co_authors: "S. Verma, T. Sengupta",
      abstract:
        "Establishes heterogeneous treatment effect estimators for platform subsidy interventions.",
      created_at: now,
    },
  ];

  const research_projects: ResearchProject[] = [
    {
      id: "proj-1",
      scholar_profile_id: "sch-1",
      title: "OpenSciLM: Auditable Scientific Literature Synthesis Engine",
      description:
        "Building an open-source benchmark and retrieval-augmented verification pipeline to detect citation hallucinations in LLM-generated literature reviews.",
      status: "ongoing",
      technologies: ["PyTorch", "HuggingFace", "vLLM", "FAISS", "Python"],
      start_year: 2025,
      project_url: "https://github.com",
      created_at: now,
    },
    {
      id: "proj-2",
      scholar_profile_id: "sch-2",
      title: "AeroSwarm-ROS2: Open Hardware Testbed for Multi-UAV Cooperative Mapping",
      description:
        "Developing lightweight onboard C++ ROS2 nodes for collaborative 3D occupancy mapping across heterogeneous micro-aerial vehicles.",
      status: "ongoing",
      technologies: ["ROS2", "C++17", "OpenVINS", "OctoMap"],
      start_year: 2024,
      project_url: "https://github.com",
      created_at: now,
    },
    {
      id: "proj-3",
      scholar_profile_id: "sch-3",
      title: "NeuroScreen-India: Multi-Centric Longitudinal MRI Harmonization",
      description:
        "Standardizing cross-scanner MRI preprocessing protocols to eliminate site-specific batch effects in clinical cohorts.",
      status: "ongoing",
      technologies: ["MONAI", "Python", "NiBabel", "R"],
      start_year: 2024,
      created_at: now,
    },
  ];

  const student_profiles: StudentProfile[] = [
    {
      id: "stu-1",
      profile_id: "usr-student-1",
      college_university: "National Institute of Technology Karnataka (NITK), Surathkal",
      degree: "B.Tech",
      department: "Computer Science and Engineering",
      current_year_semester: "3rd Year (6th Semester)",
      graduation_year: 2027,
      academic_interests: [
        "Machine Learning",
        "Computer Vision",
        "Natural Language Processing",
        "Scientific Computing",
      ],
      preferred_domains: ["Engineering", "Science"],
      skills: ["Python", "PyTorch", "Data Structures", "Linear Algebra", "Git", "Linux"],
      programming_languages: ["Python", "C++", "TypeScript", "SQL"],
      previous_projects:
        "1. Chest X-Ray Pneumonia Classification using Vision Transformers (94.2% test F1-score).\n2. Distributed Key-Value Store in C++ using Raft Consensus.",
      research_experience:
        "Undergraduate Research Assistant at NITK Systems Lab (6 months) working on model quantization for edge devices.",
      certifications: [
        "DeepLearning.AI Machine Learning Specialization",
        "NPTEL Deep Learning (Elite + Gold)",
      ],
      resume_url: "/sample-documents/aarav-sharma-cv.pdf",
      linkedin_url: "https://linkedin.com/in/aarav-sharma-demo",
      github_url: "https://github.com/aarav-sharma-demo",
      portfolio_url: "https://aaravsharma.dev",
      bio: "Third-year CSE undergraduate passionate about interpretable deep learning and computer vision research.",
      created_at: now,
      updated_at: now,
    },
    {
      id: "stu-2",
      profile_id: "usr-student-2",
      college_university: "Vellore Institute of Technology (VIT), Vellore",
      degree: "B.Tech",
      department: "Biotechnology & Bioinformatics",
      current_year_semester: "4th Year (7th Semester)",
      graduation_year: 2026,
      academic_interests: ["Medical Imaging", "Bioinformatics", "Computational Neuroscience"],
      preferred_domains: ["Medical and Healthcare", "Science"],
      skills: ["Python", "R", "Bioconductor", "ImageJ", "MONAI", "Statistical Modeling"],
      programming_languages: ["Python", "R", "Bash"],
      previous_projects:
        "1. Brain Tumor Segmentation on BraTS Dataset using 3D U-Net.\n2. Single-Cell RNA-Seq Differential Expression Pipeline in R.",
      research_experience:
        "Completed a summer project on genomic sequence alignment algorithms.",
      certifications: ["Coursera Genomic Data Science Specialization"],
      resume_url: "/sample-documents/diya-nair-cv.pdf",
      linkedin_url: "https://linkedin.com/in/diya-nair-demo",
      github_url: "https://github.com/diya-nair-demo",
      portfolio_url: "https://diyanair.bio",
      bio: "Final-year Biotechnology student bridging clinical neuroimaging and deep learning diagnostics.",
      created_at: now,
      updated_at: now,
    },
  ];

  const internships: Internship[] = [
    {
      id: "int-1",
      scholar_profile_id: "sch-1",
      domain_id: "dom-engineering",
      specialization_id: "spec-engineering-artificial-intelligence-and-machine-learning",
      title: "Research Intern — Mechanistic Interpretability in Multimodal Vision-Language Models",
      description:
        "Collaborate on dissecting cross-attention circuits in open-weights vision-language models (LLaVA / Qwen-VL) applied to scientific diagram comprehension. Selected interns will design probing benchmarks, run activation patching experiments, and co-author a workshop/conference submission.",
      required_skills: ["Python", "PyTorch", "Transformers", "Linear Algebra", "LaTeX"],
      eligibility_criteria:
        "3rd/4th year B.Tech/B.E. or M.Tech/M.S. students in CS, AI, Data Science, or Mathematics with strong PyTorch fundamentals.",
      duration: "10 Weeks (Summer / Semester Track)",
      available_positions: 2,
      mode: "Hybrid",
      application_deadline: "2027-01-31",
      stipend: "₹15,000 / month + Co-authorship Opportunity",
      status: "Open",
      moderation_status: "approved",
      created_at: now,
      updated_at: now,
    },
    {
      id: "int-2",
      scholar_profile_id: "sch-1",
      domain_id: "dom-engineering",
      specialization_id: "spec-engineering-data-science",
      title: "Research Intern — Graph Neural Networks for Materials & Molecular Discovery",
      description:
        "Implement and benchmark equivariant graph neural networks on crystalline materials datasets. You will work directly on data curation, baseline evaluation, and uncertainty quantification.",
      required_skills: ["Python", "PyTorch Geometric", "Graph Algorithms", "NumPy"],
      eligibility_criteria:
        "Undergraduate or postgraduate students in Engineering or Physical Sciences with experience in deep learning.",
      duration: "12 Weeks",
      available_positions: 2,
      mode: "Remote",
      application_deadline: "2027-02-15",
      stipend: "Academic Credit + Letter of Recommendation",
      status: "Open",
      moderation_status: "approved",
      created_at: now,
      updated_at: now,
    },
    {
      id: "int-3",
      scholar_profile_id: "sch-2",
      domain_id: "dom-engineering",
      specialization_id: "spec-engineering-robotics-and-automation",
      title: "Autonomous Quadrotor Swarm Simulation & ROS2 Control Intern",
      description:
        "Develop and test decentralized obstacle avoidance algorithms in ROS2 Humble and Gazebo/Isaac Sim for multi-UAV indoor exploration.",
      required_skills: ["C++", "ROS2", "Python", "Control Systems", "Linux"],
      eligibility_criteria:
        "2nd to 4th year students in Robotics, ECE, Electrical, Mechanical, or Computer Science Engineering.",
      duration: "8 Weeks",
      available_positions: 3,
      mode: "On-site",
      application_deadline: "2027-01-20",
      stipend: "₹12,000 / month",
      status: "Open",
      moderation_status: "approved",
      created_at: now,
      updated_at: now,
    },
    {
      id: "int-4",
      scholar_profile_id: "sch-3",
      domain_id: "dom-medical",
      specialization_id: "spec-medical-medical-imaging",
      title: "3D Brain MRI Biomarker Segmentation & Clinical Radiomics Research Intern",
      description:
        "Work on self-supervised 3D Vision Transformers using the MONAI framework to segment white-matter hyperintensities from longitudinal clinical MRI scans.",
      required_skills: ["Python", "MONAI / PyTorch", "Medical Image Processing", "Biostatistics"],
      eligibility_criteria:
        "Students in Biomedical Engineering, Biotechnology, Bioinformatics, Medical Sciences, or Computer Science.",
      duration: "12 Weeks",
      available_positions: 2,
      mode: "Remote",
      application_deadline: "2027-02-28",
      stipend: "₹10,000 / month + Publication Co-authorship",
      status: "Open",
      moderation_status: "approved",
      created_at: now,
      updated_at: now,
    },
    {
      id: "int-5",
      scholar_profile_id: "sch-4",
      domain_id: "dom-management",
      specialization_id: "spec-management-business-analytics",
      title: "Causal Machine Learning & Econometric Modeling Research Intern",
      description:
        "Assist in empirical data analysis of large-scale marketplace pricing experiments using Double/Debiased ML and panel econometric methods in R and Python.",
      required_skills: ["R", "Python", "Econometrics", "SQL", "Statistical Inference"],
      eligibility_criteria:
        "Students in Management, Economics, Statistics, Commerce, or Data Science with strong quantitative coursework.",
      duration: "8 Weeks",
      available_positions: 2,
      mode: "Remote",
      application_deadline: "2027-02-10",
      stipend: "₹12,500 / month",
      status: "Open",
      moderation_status: "approved",
      created_at: now,
      updated_at: now,
    },
  ];

  const internship_applications: InternshipApplication[] = [
    {
      id: "app-1",
      internship_id: "int-1",
      student_profile_id: "stu-1",
      scholar_profile_id: "sch-1",
      student_full_name: "Aarav Sharma",
      student_email: "aarav.sharma@nitk.edu.in",
      student_phone: "+91 97400 12345",
      college_university: "National Institute of Technology Karnataka (NITK), Surathkal",
      degree: "B.Tech",
      department: "Computer Science and Engineering",
      current_academic_year: "3rd Year (6th Semester)",
      research_interests: ["Mechanistic Interpretability", "Multimodal Learning", "Computer Vision"],
      technical_skills: ["Python", "PyTorch", "Transformers", "CUDA", "LaTeX"],
      statement_of_purpose:
        "I have closely followed your NeurIPS 2025 paper on Sparse Concept Bottlenecks and implemented activation patching experiments on ViT-B/16. Joining this research internship will allow me to contribute rigorously to multimodal circuit analysis.",
      relevant_experience:
        "6 months as Undergraduate Research Assistant at NITK Systems Lab; trained Vision Transformer baselines and authored reproducible PyTorch evaluation suites.",
      expected_availability: "25 hours/week during semester; 40 hours/week during vacation",
      preferred_duration: "10 Weeks",
      resume_url: "/sample-documents/aarav-sharma-cv.pdf",
      portfolio_url: "https://aaravsharma.dev",
      linkedin_url: "https://linkedin.com/in/aarav-sharma-demo",
      additional_message: "Happy to share my GitHub repository with attention rollout visualizations.",
      status: "Shortlisted",
      scholar_private_notes:
        "Strong PyTorch background and already familiar with concept bottleneck literature. Scheduled technical discussion.",
      is_reported: false,
      submitted_at: new Date(Date.now() - 86400000 * 4).toISOString(),
      updated_at: new Date(Date.now() - 86400000 * 1).toISOString(),
    },
    {
      id: "app-2",
      internship_id: "int-4",
      student_profile_id: "stu-2",
      scholar_profile_id: "sch-3",
      student_full_name: "Diya Nair",
      student_email: "diya.nair@vit.ac.in",
      student_phone: "+91 94440 54321",
      college_university: "Vellore Institute of Technology (VIT), Vellore",
      degree: "B.Tech",
      department: "Biotechnology & Bioinformatics",
      current_academic_year: "4th Year (7th Semester)",
      research_interests: ["Medical Imaging", "3D MRI Segmentation", "Neuroscience"],
      technical_skills: ["Python", "MONAI", "R", "NiBabel", "3D U-Net"],
      statement_of_purpose:
        "My senior capstone focuses on 3D volumetric brain MRI segmentation on the BraTS dataset. Working under Dr. Meera Krishnan on diffusion tensor MRI biomarkers directly aligns with my postgraduate research goals.",
      relevant_experience:
        "Implemented 3D U-Net and Swin-UNETR pipelines in MONAI with Dice score 0.89 on multi-modal brain MRI.",
      expected_availability: "30 hours/week starting immediately",
      preferred_duration: "12 Weeks",
      resume_url: "/sample-documents/diya-nair-cv.pdf",
      portfolio_url: "https://diyanair.bio",
      linkedin_url: "https://linkedin.com/in/diya-nair-demo",
      additional_message: "Available for remote collaboration across all clinical biostatistics tasks.",
      status: "Submitted",
      scholar_private_notes: "",
      is_reported: false,
      submitted_at: new Date(Date.now() - 86400000 * 2).toISOString(),
      updated_at: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
  ];

  const saved_scholars: SavedScholar[] = [
    {
      id: "sav-1",
      student_profile_id: "stu-1",
      scholar_profile_id: "sch-1",
      created_at: now,
    },
    {
      id: "sav-2",
      student_profile_id: "stu-1",
      scholar_profile_id: "sch-2",
      created_at: now,
    },
  ];

  const career_listings: CareerListing[] = [
    {
      id: "car-1",
      title: "University Partnerships & Academic Outreach Lead",
      department: "Institutional Relations",
      location: "Bengaluru / Hybrid",
      employment_type: "Full-time",
      description:
        "Partner with Deans of Research, Doctoral Councils, and Innovation Cells across premier universities to onboard verified PhD scholars and research labs onto STARSKY.",
      requirements: [
        "Master's degree or PhD familiarity with higher-education ecosystems",
        "3+ years experience in academic program management or ed-tech partnerships",
        "Strong communication skills with faculty and research scholars",
      ],
      application_email: "careers@starsky.edu",
      is_published: true,
      closing_date: "2027-03-31",
      created_at: now,
      updated_at: now,
    },
    {
      id: "car-2",
      title: "Full-Stack Platform Engineer (Next.js & PostgreSQL)",
      department: "Platform Engineering",
      location: "Remote (India)",
      employment_type: "Full-time",
      description:
        "Architect and scale STARSKY's research discovery, scholar verification, and collaborative mentorship workflows using Next.js, TypeScript, and Supabase PostgreSQL.",
      requirements: [
        "Strong proficiency in TypeScript, React, Next.js App Router, and PostgreSQL",
        "Experience designing secure role-based access control and RLS policies",
        "Passion for building tools for the scientific and academic community",
      ],
      application_email: "careers@starsky.edu",
      is_published: true,
      closing_date: "2027-04-15",
      created_at: now,
      updated_at: now,
    },
  ];

  const contact_messages: ContactMessage[] = [
    {
      id: "msg-1",
      name: "Prof. Arvind Subramanian",
      email: "dean.research@nitw.ac.in",
      subject: "Institutional MoU for Doctoral Mentorship Program",
      message:
        "We would like to explore onboarding 45 doctoral scholars from NIT Warangal across Engineering and Sciences onto STARSKY for our upcoming summer undergraduate research fellowship.",
      status: "unread",
      created_at: new Date(Date.now() - 86400000).toISOString(),
      updated_at: new Date(Date.now() - 86400000).toISOString(),
    },
  ];

  const testimonials: Testimonial[] = [
    {
      id: "test-1",
      author_name: "Aarav Sharma",
      author_role: "B.Tech CSE Undergraduate",
      institution: "NIT Karnataka, Surathkal",
      quote:
        "Before STARSKY, cold-emailing professors rarely got responses. Through STARSKY, I connected directly with a PMRF PhD scholar at IISc Bengaluru and contributed to a NeurIPS workshop submission.",
      avatar_url:
        "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=300&q=80",
      rating: 5,
      is_featured: true,
      display_order: 1,
      created_at: now,
    },
    {
      id: "test-2",
      author_name: "Ananya Raghavan",
      author_role: "PhD Scholar (PMRF)",
      institution: "IISc Bengaluru",
      quote:
        "STARSKY helped me find motivated undergraduate interns with the exact PyTorch and linear algebra skills needed for our multimodal interpretability experiments—saving weeks of screening.",
      avatar_url:
        "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80",
      rating: 5,
      is_featured: true,
      display_order: 2,
      created_at: now,
    },
    {
      id: "test-3",
      author_name: "Dr. Meera Krishnan",
      author_role: "Doctoral Researcher in Neuroimaging",
      institution: "AIIMS New Delhi",
      quote:
        "Interdisciplinary medical research requires students from both life sciences and computer science. STARSKY's structured domain taxonomy makes cross-disciplinary collaboration effortless.",
      avatar_url:
        "https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=300&q=80",
      rating: 5,
      is_featured: true,
      display_order: 3,
      created_at: now,
    },
  ];

  const announcements: Announcement[] = [
    {
      id: "ann-1",
      title: "2027 Summer & Semester Research Internship Applications Now Open",
      content:
        "Explore verified PhD scholars across 9 academic domains and apply early for remote, hybrid, and on-site research mentorship positions.",
      audience: "all",
      priority: "important",
      is_active: true,
      created_at: now,
    },
  ];

  const website_settings: WebsiteSettings = {
    id: "settings-1",
    site_name: "STARSKY",
    tagline: "Connecting Research Minds. Creating Opportunities.",
    logo_text: "STARSKY",
    hero_heading: "Where Student Ambitions Meet Research Excellence.",
    hero_description:
      "Discover research opportunities, connect with experienced PhD scholars, and turn your academic curiosity into real-world research experience.",
    hero_image_url:
      "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1400&q=85",
    about_title: "Bridging Academic Curiosity and Doctoral Research Mentorship",
    about_content:
      "STARSKY was founded to solve a fundamental disconnect in higher education: thousands of PhD scholars possess deep domain expertise in experimental design, scientific computing, clinical analysis, and academic publishing, while ambitious undergraduate and postgraduate students struggle to find structured research guidance beyond their immediate classrooms. STARSKY creates a verified, transparent bridge where scholars mentor capable student collaborators on real-world research problems.",
    mission_statement:
      "To democratize access to high-impact academic research mentorship by connecting motivated undergraduate and postgraduate students with verified PhD scholars across every discipline.",
    vision_statement:
      "A global academic ecosystem where every curious student can contribute to frontier research and every doctoral scholar can build agile, collaborative research teams.",
    contact_email: "contact@starsky.edu",
    contact_phone: "+91 (800) 555-0199",
    contact_address: "STARSKY Academic Innovation Hub, Research Park, Bengaluru 560012, India",
    footer_text:
      "STARSKY is a dedicated academic research collaboration and internship discovery platform connecting verified PhD scholars with undergraduate and postgraduate students.",
    social_links: {
      linkedin: "https://linkedin.com",
      twitter: "https://x.com",
      github: "https://github.com",
    },
    seo_title: "STARSKY — Connecting Research Minds. Creating Opportunities.",
    seo_description:
      "Discover research internships and mentorship under verified PhD scholars across Engineering, Medicine, Science, Management, Law, and Humanities.",
    maintenance_mode: false,
    allow_registrations: true,
    allow_student_registrations: true,
    allow_scholar_registrations: true,
    enable_email_notifications: true,
    updated_at: now,
  };

  const admin_roles: AdminRoleRecord[] = [
    {
      id: "adm-role-1",
      profile_id: "usr-admin-1",
      role_title: "Chief Platform Administrator",
      is_super_admin: true,
      permissions: [
        "manage_users",
        "verify_scholars",
        "manage_domains",
        "manage_internships",
        "manage_applications",
        "manage_cms",
        "manage_settings",
        "manage_admins",
      ],
      created_at: now,
    },
  ];

  const activity_logs: ActivityLog[] = [
    {
      id: "log-1",
      actor_profile_id: "usr-admin-1",
      actor_name: "Dr. Vikramaditya Sen",
      actor_role: "admin",
      action: "Verified PhD Scholar Profile",
      entity_type: "phd_scholar_profiles",
      entity_id: "sch-1",
      details: "Verified institutional credentials for Ananya Raghavan (IISc Bengaluru).",
      created_at: now,
    },
    {
      id: "log-2",
      actor_profile_id: "usr-student-1",
      actor_name: "Aarav Sharma",
      actor_role: "student",
      action: "Submitted Internship Application",
      entity_type: "internship_applications",
      entity_id: "app-1",
      details: "Applied for Mechanistic Interpretability in Multimodal Vision-Language Models.",
      created_at: now,
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: "notif-1",
      recipient_profile_id: "usr-student-1",
      title: "Application Shortlisted",
      message:
        "Your application for 'Research Intern — Mechanistic Interpretability in Multimodal Vision-Language Models' with Ananya Raghavan has been shortlisted!",
      type: "success",
      link_url: "/dashboard/student/applications",
      is_read: false,
      created_at: now,
    },
    {
      id: "notif-2",
      recipient_profile_id: "usr-scholar-1",
      title: "New Research Internship Application",
      message:
        "Aarav Sharma (NITK Surathkal) submitted an application for 'Research Intern — Mechanistic Interpretability in Multimodal Vision-Language Models'.",
      type: "info",
      link_url: "/dashboard/scholar/applications",
      is_read: false,
      created_at: now,
    },
    {
      id: "notif-3",
      recipient_profile_id: "usr-scholar-3",
      title: "New Research Internship Application",
      message:
        "Diya Nair (VIT Vellore) applied for '3D Brain MRI Biomarker Segmentation & Clinical Radiomics Research Intern'.",
      type: "info",
      link_url: "/dashboard/scholar/applications",
      is_read: false,
      created_at: now,
    },
    {
      id: "notif-4",
      recipient_profile_id: "usr-admin-1",
      title: "Pending PhD Scholar Verification",
      message:
        "Kabir Sen (TIFR Mumbai) registered as a PhD Scholar and is awaiting credential verification.",
      type: "warning",
      link_url: "/admin/scholars",
      is_read: false,
      created_at: now,
    },
    {
      id: "notif-5",
      recipient_profile_id: "usr-admin-1",
      title: "New Institutional Inquiry Received",
      message:
        "Prof. Arvind Subramanian submitted a contact message regarding an Institutional MoU.",
      type: "info",
      link_url: "/admin/messages",
      is_read: false,
      created_at: now,
    },
  ];

  return {
    profiles,
    student_profiles,
    student_projects: [],
    phd_scholar_profiles,
    academic_domains: domains,
    specializations,
    publications,
    research_projects,
    internships,
    internship_applications,
    saved_scholars,
    subscription_plans: createDefaultSubscriptionPlans(now),
    user_subscriptions: [],
    subscription_transactions: [],
    scholar_contact_requests: [],
    career_listings,
    contact_messages,
    testimonials,
    announcements,
    website_settings: {
      ...website_settings,
      enable_premium_system: true,
      free_scholar_limit: 5,
    },
    admin_roles,
    activity_logs,
    notifications,
    researcher_verifications: [],
    research_passports: [],
    project_milestones: [],
    saved_opportunities: [],
    institutions: [],
    institution_members: [],
    partnership_enquiries: [],
    knowledge_categories: [],
    knowledge_articles: [],
    platform_reports: [],
  };
}

function createDefaultSubscriptionPlans(now: string): SubscriptionPlan[] {
  return [
    {
      id: "plan-monthly",
      name: "Monthly Research Explorer",
      billing_cycle: "monthly",
      price: 499,
      currency: "INR",
      duration_days: 30,
      description:
        "Ideal for students actively exploring summer or semester research internships.",
      features: [
        "Full access to all verified PhD scholar profiles",
        "Advanced search & filtering across all 9 academic domains",
        "Direct PhD Scholar Contact & research inquiry messaging",
        "Priority visibility on internship applications",
      ],
      is_active: true,
      is_popular: false,
      display_order: 1,
      created_at: now,
      updated_at: now,
    },
    {
      id: "plan-quarterly",
      name: "Quarterly Scholar Network",
      billing_cycle: "quarterly",
      price: 1199,
      currency: "INR",
      duration_days: 90,
      description:
        "Most popular choice for semester-long mentorship discovery and multi-lab networking.",
      features: [
        "Full access to all verified PhD scholar profiles",
        "Advanced researcher discovery & specialization filters",
        "Direct PhD Scholar Contact & messaging",
        "Expanded research networking opportunities",
        "Save 20% compared to monthly billing",
      ],
      is_active: true,
      is_popular: true,
      display_order: 2,
      created_at: now,
      updated_at: now,
    },
    {
      id: "plan-yearly",
      name: "Annual Academic Pro",
      billing_cycle: "yearly",
      price: 3499,
      currency: "INR",
      duration_days: 365,
      description:
        "Year-round access for dedicated undergraduate and postgraduate researchers building publication portfolios.",
      features: [
        "Unlimited year-round PhD scholar directory access",
        "Unlimited direct scholar contact requests",
        "Advanced cross-disciplinary researcher discovery",
        "Long-term thesis & publication collaboration access",
        "Save over 40% with annual academic pricing",
      ],
      is_active: true,
      is_popular: false,
      display_order: 3,
      created_at: now,
      updated_at: now,
    },
  ];
}

function ensureAdditionalApprovedScholars(store: DatabaseStore, now: string): boolean {
  let mutated = false;

  // Ensure sch-5 (Kabir Sen, TIFR Mumbai) is approved if present so the first 5 scholars are approved
  const sch5 = store.phd_scholar_profiles.find((s) => s.id === "sch-5");
  if (sch5 && sch5.verification_status !== "approved") {
    sch5.verification_status = "approved";
    sch5.verified_by = "usr-admin-1";
    sch5.verified_at = now;
    sch5.is_featured = true;
    mutated = true;
  }

  const additionalProfiles: Profile[] = [
    {
      id: "usr-scholar-6",
      email: "nitya.balasubramanian@iitm.ac.in",
      password_hash: hashPassword("Scholar@2026"),
      full_name: "Dr. Nitya Balasubramanian",
      avatar_url:
        "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=500&q=80",
      phone: "+91 94451 88210",
      gender: "Female",
      country: "India",
      state: "Tamil Nadu",
      city: "Chennai",
      role: "scholar",
      status: "active",
      email_verified: true,
      onboarding_completed: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "usr-scholar-7",
      email: "arjun.chatterjee@nls.ac.in",
      password_hash: hashPassword("Scholar@2026"),
      full_name: "Arjun Chatterjee",
      avatar_url:
        "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=500&q=80",
      phone: "+91 98452 77319",
      gender: "Male",
      country: "India",
      state: "Karnataka",
      city: "Bengaluru",
      role: "scholar",
      status: "active",
      email_verified: true,
      onboarding_completed: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "usr-scholar-8",
      email: "priya.shekhawat@iari.res.in",
      password_hash: hashPassword("Scholar@2026"),
      full_name: "Priya Shekhawat",
      avatar_url:
        "https://images.unsplash.com/photo-1567532939604-b6b5b0db2604?auto=format&fit=crop&w=500&q=80",
      phone: "+91 98109 64230",
      gender: "Female",
      country: "India",
      state: "Delhi",
      city: "New Delhi",
      role: "scholar",
      status: "active",
      email_verified: true,
      onboarding_completed: true,
      created_at: now,
      updated_at: now,
    },
  ];

  const additionalScholars: PhdScholarProfile[] = [
    {
      id: "sch-6",
      profile_id: "usr-scholar-6",
      university_institution: "Indian Institute of Technology (IIT) Madras",
      department: "Department of Electrical Engineering & Cyber-Physical Security",
      highest_qualification: "M.Tech",
      research_field: "Engineering",
      specialization: "Cybersecurity",
      domain_id: "dom-engineering",
      specialization_id: "spec-engineering-cybersecurity",
      enrollment_year: 2022,
      expected_completion_year: 2026,
      current_research_topic:
        "Post-Quantum Lattice-Based Cryptography and Side-Channel Resilient Hardware Accelerators",
      biography:
        "Doctoral researcher at IIT Madras designing side-channel resistant post-quantum cryptographic primitives (CRYSTALS-Kyber / Dilithium) on RISC-V SoCs and FPGA architectures.",
      education_summary:
        "Ph.D. in Electrical Engineering, IIT Madras • M.Tech in Microelectronics & VLSI, IIT Madras.",
      research_interests: [
        "Post-Quantum Cryptography",
        "Hardware Security",
        "Side-Channel Analysis",
        "RISC-V SoC Design",
      ],
      technical_skills: ["Verilog", "SystemVerilog", "C", "Python", "Vivado", "Cryptography"],
      research_tools: ["Xilinx Vivado", "ChipWhisperer", "SageMath", "Verilator", "Git"],
      certifications: ["Qualcomm Innovation Fellowship India Finalist"],
      google_scholar_url: "https://scholar.google.com",
      orcid_id: "0000-0002-7192-4410",
      linkedin_url: "https://linkedin.com",
      github_url: "https://github.com",
      personal_website_url: "https://iitm.ac.in",
      internship_availability: true,
      verification_status: "approved",
      verified_by: "usr-admin-1",
      verified_at: now,
      profile_views: 192,
      is_featured: false,
      created_at: now,
      updated_at: now,
    },
    {
      id: "sch-7",
      profile_id: "usr-scholar-7",
      university_institution: "National Law School of India University (NLSIU), Bengaluru",
      department: "Centre for Technology, Law and Policy",
      highest_qualification: "M.Phil",
      research_field: "Law",
      specialization: "Cyber and Technology Law",
      domain_id: "dom-law",
      specialization_id: "spec-law-cyber-and-technology-law",
      enrollment_year: 2023,
      expected_completion_year: 2027,
      current_research_topic:
        "Algorithmic Accountability, Cross-Border Data Sovereignty, and Liability Frameworks for Frontier AI Systems",
      biography:
        "Doctoral fellow at NLSIU Bengaluru examining comparative AI regulation, digital competition law, and constitutional privacy safeguards across the EU AI Act and Digital Personal Data Protection regimes.",
      education_summary:
        "Ph.D. in Technology Law, NLSIU Bengaluru • LL.M. in Law & Technology, NUJS Kolkata.",
      research_interests: [
        "AI Governance & Regulation",
        "Data Privacy Law",
        "Intellectual Property in Generative AI",
        "Digital Competition Policy",
      ],
      technical_skills: [
        "Legal Empirical Research",
        "Comparative Jurisprudence",
        "Policy Drafting",
        "Statutory Interpretation",
      ],
      research_tools: ["SCC Online", "HeinOnline", "Westlaw", "Zotero", "NVivo"],
      certifications: ["UGC-NET JRF in Law"],
      google_scholar_url: "https://scholar.google.com",
      orcid_id: "0000-0001-6320-8815",
      linkedin_url: "https://linkedin.com",
      github_url: "",
      personal_website_url: "https://nls.ac.in",
      internship_availability: true,
      verification_status: "approved",
      verified_by: "usr-admin-1",
      verified_at: now,
      profile_views: 164,
      is_featured: false,
      created_at: now,
      updated_at: now,
    },
    {
      id: "sch-8",
      profile_id: "usr-scholar-8",
      university_institution: "ICAR — Indian Agricultural Research Institute (IARI), New Delhi",
      department: "Division of Agricultural Physics & Precision Agronomy",
      highest_qualification: "M.Sc.",
      research_field: "Agriculture",
      specialization: "Precision Agronomy",
      domain_id: "dom-agriculture",
      specialization_id: "spec-agriculture-precision-agronomy",
      enrollment_year: 2022,
      expected_completion_year: 2026,
      current_research_topic:
        "Hyperspectral UAV Remote Sensing and Crop Evapotranspiration Modeling for Climate-Resilient Wheat Cultivars",
      biography:
        "Doctoral researcher at ICAR-IARI integrating multispectral drone imagery, Sentinel-2 satellite telemetry, and machine learning crop-yield forecasting for sustainable water management.",
      education_summary:
        "Ph.D. in Precision Agronomy, ICAR-IARI New Delhi • M.Sc. Agronomy, GBPUAT Pantnagar.",
      research_interests: [
        "Hyperspectral Remote Sensing",
        "Crop Yield Modeling",
        "Agro-Climatic Resilience",
        "Soil Moisture Telemetry",
      ],
      technical_skills: ["Google Earth Engine", "QGIS", "Python", "R", "Spatial Econometrics"],
      research_tools: ["QGIS", "ArcGIS Pro", "Google Earth Engine", "RStudio", " Pix4D"],
      certifications: ["ICAR Senior Research Fellowship (SRF) Rank 3"],
      google_scholar_url: "https://scholar.google.com",
      orcid_id: "0000-0003-4119-5508",
      linkedin_url: "https://linkedin.com",
      github_url: "https://github.com",
      personal_website_url: "https://iari.res.in",
      internship_availability: true,
      verification_status: "approved",
      verified_by: "usr-admin-1",
      verified_at: now,
      profile_views: 178,
      is_featured: false,
      created_at: now,
      updated_at: now,
    },
  ];

  for (const prof of additionalProfiles) {
    if (!store.profiles.some((p) => p.id === prof.id || p.email === prof.email)) {
      store.profiles.push(prof);
      mutated = true;
    }
  }

  for (const sch of additionalScholars) {
    if (!store.phd_scholar_profiles.some((s) => s.id === sch.id)) {
      store.phd_scholar_profiles.push(sch);
      mutated = true;
    }
  }

  return mutated;
}

function migrateLegacyStudentProjects(store: DatabaseStore, now: string): boolean {
  let mutated = false;
  if (!Array.isArray(store.student_projects)) {
    store.student_projects = [];
    mutated = true;
  }

  for (const st of store.student_profiles) {
    const existingForStudent = store.student_projects.filter(
      (p) => p.student_id === st.id || p.student_id === st.profile_id
    );
    if (existingForStudent.length === 0 && st.previous_projects && st.previous_projects.trim()) {
      // Split numbered lines or paragraphs into structured project cards without losing any data
      const rawLines = st.previous_projects
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      rawLines.forEach((line, idx) => {
        const cleaned = line.replace(/^\d+[\.\)]\s*/, "");
        const [firstPart, ...rest] = cleaned.split(/\s+using\s+|\s*[-—:]\s*/i);
        const title =
          firstPart && firstPart.length >= 3
            ? firstPart.slice(0, 100)
            : `Academic Project ${idx + 1}`;
        const description = cleaned;
        const technologies = rest.length > 0 ? rest.join(", ") : st.skills.slice(0, 3).join(", ");
        store.student_projects.push({
          id: `stu-proj-${st.id}-${idx + 1}`,
          student_id: st.id,
          title,
          description,
          technologies,
          project_url: st.portfolio_url || "",
          github_url: st.github_url || "",
          duration: "",
          created_at: st.created_at || now,
          updated_at: now,
        });
      });
      mutated = true;
    }
    st.projects = store.student_projects.filter(
      (p) => p.student_id === st.id || p.student_id === st.profile_id
    );
  }

  return mutated;
}

function ensureUpgradeCollections(store: DatabaseStore, now: string): boolean {
  let mutated = false;

  if (!Array.isArray(store.researcher_verifications)) {
    store.researcher_verifications = [];
    mutated = true;
  }
  if (!Array.isArray(store.research_passports)) {
    store.research_passports = [];
    mutated = true;
  }
  if (!Array.isArray(store.project_milestones)) {
    store.project_milestones = [];
    mutated = true;
  }
  if (!Array.isArray(store.saved_opportunities)) {
    store.saved_opportunities = [];
    mutated = true;
  }
  if (!Array.isArray(store.institutions)) {
    store.institutions = [];
    mutated = true;
  }
  if (!Array.isArray(store.institution_members)) {
    store.institution_members = [];
    mutated = true;
  }
  if (!Array.isArray(store.partnership_enquiries)) {
    store.partnership_enquiries = [];
    mutated = true;
  }
  if (!Array.isArray(store.knowledge_categories)) {
    store.knowledge_categories = [];
    mutated = true;
  }
  if (!Array.isArray(store.knowledge_articles)) {
    store.knowledge_articles = [];
    mutated = true;
  }
  if (!Array.isArray(store.platform_reports)) {
    store.platform_reports = [];
    mutated = true;
  }
  if (!Array.isArray(store.success_stories)) {
    store.success_stories = [];
    mutated = true;
  }

  // Seed Knowledge Categories if empty
  if (store.knowledge_categories.length === 0) {
    const rawCategories: { name: string; slug: string; desc: string; icon: string }[] = [
      {
        name: "Artificial Intelligence & Data Science",
        slug: "ai-data-science",
        desc: "Frontier research in deep learning, mechanistic interpretability, foundation models, and ethical AI deployment.",
        icon: "Cpu",
      },
      {
        name: "Life Sciences & Healthcare",
        slug: "life-sciences-healthcare",
        desc: "Genomics, computational biology, oncology, neuroimaging, bioinformatics, and translational medicine.",
        icon: "Activity",
      },
      {
        name: "Physical Sciences & Quantum",
        slug: "physical-sciences-quantum",
        desc: "Quantum computing, condensed matter physics, particle astrophysics, and photonics.",
        icon: "Zap",
      },
      {
        name: "Engineering & Robotics",
        slug: "engineering-robotics",
        desc: "Autonomous aerial robotics, cyber-physical systems, neuromorphic computing, and microfluidics.",
        icon: "Cog",
      },
      {
        name: "Environmental & Climate Science",
        slug: "environmental-climate-science",
        desc: "Atmospheric modeling, cryosphere telemetry, carbon sequestration, and hydrology.",
        icon: "Globe",
      },
      {
        name: "Mathematics & Theoretical Physics",
        slug: "mathematics-theoretical-physics",
        desc: "Algebraic geometry, differential equations, string theory, and algorithmic complexity.",
        icon: "Binary",
      },
      {
        name: "Social Sciences & Policy",
        slug: "social-sciences-policy",
        desc: "Computational social science, public policy analysis, economics of education, and demographic dynamics.",
        icon: "Users",
      },
      {
        name: "Humanities & Digital Archives",
        slug: "humanities-digital-archives",
        desc: "Computational linguistics, digital preservation, epigraphy, and cultural heritage analytics.",
        icon: "BookOpen",
      },
      {
        name: "Law, Ethics & Technology",
        slug: "law-ethics-technology",
        desc: "Comparative AI governance, digital rights, intellectual property in neural models, and privacy jurisprudence.",
        icon: "Shield",
      },
      {
        name: "Business & Computational Economics",
        slug: "business-computational-economics",
        desc: "Causal econometrics, algorithmic market design, quantitative finance, and game theory.",
        icon: "TrendingUp",
      },
      {
        name: "Agricultural & Food Tech",
        slug: "agricultural-food-tech",
        desc: "Precision agronomy, UAV hyperspectral crop monitoring, and climate-resilient grain genetics.",
        icon: "Compass",
      },
      {
        name: "Interdisciplinary Research",
        slug: "interdisciplinary-research",
        desc: "Convergent research paradigms crossing traditional institutional boundaries.",
        icon: "Layers",
      },
    ];

    rawCategories.forEach((cat, idx) => {
      store.knowledge_categories.push({
        id: `kcat-${cat.slug}`,
        name: cat.name,
        slug: cat.slug,
        description: cat.desc,
        display_order: idx + 1,
        icon_name: cat.icon,
        articles_count: 0,
        created_at: now,
      });
    });
    mutated = true;
  }

  // Seed Initial Knowledge Hub Articles if empty
  if (store.knowledge_articles.length === 0) {
    const articles: KnowledgeArticle[] = [
      {
        id: "art-1",
        title: "From Undergraduate Curiosity to First-Author NeurIPS: A Roadmap for Student Researchers",
        slug: "undergraduate-to-first-author-neurips-roadmap",
        category_id: "kcat-ai-data-science",
        category_slug: "ai-data-science",
        excerpt: "An actionable, step-by-step guide on how undergraduate students can structure computational experiments, write reproducible papers, and partner with doctoral mentors.",
        content: `## Navigating Frontier Machine Learning Research as a Student

Publishing in premier machine learning conferences (such as NeurIPS, ICML, and ICLR) has historically felt out of reach for undergraduate researchers. However, the open-source revolution and doctoral mentorship platforms like STARSKY have dismantled these barriers.

### 1. Developing Experimental Rigor
Most rejected papers do not fail because of bad ideas; they fail due to irreproducible baselines and uncalibrated metrics.
- **Pin random seeds** across all PyTorch and JAX runs.
- **Compute confidence intervals** across at least 5 distinct random initializations.
- **Log all hyperparameter sweeps** using reproducible configurations.

### 2. Finding and Collaborating with PhD Scholars
Doctoral candidates are actively seeking focused, dedicated collaborators who can implement baselines, parse datasets, and execute ablations. Be proactive:
1. Read their most recent publications before reaching out.
2. Formulate 2-3 specific questions or potential extension ideas.
3. Commit to realistic, consistent weekly milestones.

### 3. Writing the Manuscript
Start writing early. Do not leave writing to the final 2 weeks before deadline. A strong paper begins with clear problem formulation, concise mathematical notation, and human-interpretable visualizations.`,
        author_name: "Ananya Raghavan",
        author_title: "PhD Fellow, IISc Department of Computational and Data Sciences",
        reading_time_minutes: 8,
        tags: ["Machine Learning", "Academic Publishing", "Research Methodology", "NeurIPS"],
        status: "published",
        is_featured: true,
        views_count: 1420,
        meta_title: "Undergraduate to First-Author NeurIPS Guide | STARSKY Knowledge Hub",
        meta_description: "A comprehensive roadmap for undergraduate students navigating frontier AI research and doctoral mentorship.",
        published_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: "art-2",
        title: "Demystifying 3D Medical Imaging Biomarkers with Deep Radiomics",
        slug: "demystifying-3d-medical-imaging-radiomics",
        category_id: "kcat-life-sciences-healthcare",
        category_slug: "life-sciences-healthcare",
        excerpt: "A deep dive into volumetric MRI segmentation, clinical annotation pitfalls, and translating tensor representations to clinical oncology decisions.",
        content: `## The Convergence of Deep Radiomics and Clinical Practice

Translating computer vision to oncology requires navigating challenges unique to multi-parametric volumetric imaging.

### Volumetric Resolution & Anisotropic Spacing
Unlike natural 2D images, clinical MRI scans frequently have anisotropic voxel spacing (e.g. 0.5mm x 0.5mm in-plane, but 5.0mm slice thickness). Resampling to isotropic coordinates is an essential preprocessing step.

### MONAI and PyTorch Pipelines
Using specialized frameworks like MONAI guarantees proper orientation correction (RAS+ coordinates) and preserves metadata such as b-values in diffusion-weighted imaging.`,
        author_name: "Dr. Meera Krishnan",
        author_title: "Doctoral Researcher, AIIMS & IIT Delhi Biomedical Center",
        reading_time_minutes: 10,
        tags: ["Medical AI", "Neuroimaging", "Radiomics", "MONAI"],
        status: "published",
        is_featured: true,
        views_count: 980,
        meta_title: "Deep Radiomics & 3D Medical Imaging | STARSKY Knowledge Hub",
        meta_description: "Clinical guidelines on volumetric MRI segmentation and deep radiomics.",
        published_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: "art-3",
        title: "Governing Generative AI: Comparative Analysis of the EU AI Act and DPDP Frameworks",
        slug: "governing-generative-ai-comparative-analysis",
        category_id: "kcat-law-ethics-technology",
        category_slug: "law-ethics-technology",
        excerpt: "Critical legal jurisprudence on foundational model copyright, algorithmic transparency, and training data compliance across global jurisdictions.",
        content: `## The Shifting Landscape of Algorithmic Governance

As large multimodal models penetrate critical societal infrastructure, legal frameworks are racing to enforce accountability without stifling fundamental scientific research.

### High-Risk Classification
Under the EU AI Act, general-purpose AI models with systemic risk face stringent requirements regarding watermarking, energy consumption auditing, and adversarial red-teaming.

### Implications for Academic Researchers
Research exemptions remain pivotal. Academic researchers exploring alignment and safety vulnerabilities must understand the boundaries of sanctioned disclosure.`,
        author_name: "Arjun Chatterjee",
        author_title: "Doctoral Fellow, National Law School of India University",
        reading_time_minutes: 12,
        tags: ["AI Governance", "Technology Law", "Data Privacy", "Copyright"],
        status: "published",
        is_featured: false,
        views_count: 670,
        meta_title: "Comparative AI Governance | STARSKY Knowledge Hub",
        meta_description: "Comparative legal analysis of generative AI regulation.",
        published_at: now,
        created_at: now,
        updated_at: now,
      },
      {
        id: "art-4",
        title: "Tensor Networks for Quantum Simulation on NISQ Hardware",
        slug: "tensor-networks-quantum-simulation-nisq",
        category_id: "kcat-physical-sciences-quantum",
        category_slug: "physical-sciences-quantum",
        excerpt: "How matrix product states and PEPS allow researchers to benchmark noisy intermediate-scale quantum devices against classical supercomputers.",
        content: `## Taming the Exponential Hilbert Space

Simulating quantum many-body systems on classical hardware faces the curse of dimensionality: an N-qubit state space scales as 2^N. Tensor networks provide a structured compression paradigm based on entanglement entropy area laws.

### Matrix Product States (MPS)
For 1D quantum spin chains with short-range interactions, the entanglement entropy of a subsystem scales with its boundary rather than its volume, making MPS representations exact up to small truncation errors.`,
        author_name: "Kabir Sen",
        author_title: "Doctoral Fellow, TIFR Mumbai Condensed Matter Physics",
        reading_time_minutes: 14,
        tags: ["Quantum Information", "Tensor Networks", "NISQ", "Physics"],
        status: "published",
        is_featured: false,
        views_count: 530,
        meta_title: "Tensor Networks for Quantum Simulation | STARSKY Knowledge Hub",
        meta_description: "Matrix product states and quantum many-body simulation techniques.",
        published_at: now,
        created_at: now,
        updated_at: now,
      },
    ];

    store.knowledge_articles.push(...articles);

    for (const cat of store.knowledge_categories) {
      cat.articles_count = store.knowledge_articles.filter(
        (a) => a.category_id === cat.id || a.category_slug === cat.slug
      ).length;
    }
    mutated = true;
  }

  // Seed Premier Institutions if empty
  if (store.institutions.length === 0) {
    const premierInstitutions: Institution[] = [
      {
        id: "inst-iisc",
        name: "Indian Institute of Science (IISc)",
        slug: "iisc-bengaluru",
        code: "IISC",
        type: "University",
        country: "India",
        state: "Karnataka",
        city: "Bengaluru",
        website_url: "https://iisc.ac.in",
        domain_email_suffix: "iisc.ac.in",
        accreditation: "Institute of Eminence (IoE), NAAC A++",
        verification_status: "verified",
        tier: "Platinum",
        contact_person_name: "Prof. Ananth Ramaswamy",
        contact_person_email: "dean.research@iisc.ac.in",
        contact_person_phone: "+91 80 2293 2004",
        departments: [
          "Computational and Data Sciences",
          "Electrical Communication Engineering",
          "Centre for Nano Science and Engineering",
          "Molecular Reproduction, Development and Genetics",
        ],
        active_scholars_count: 24,
        active_internships_count: 8,
        created_at: now,
        updated_at: now,
      },
      {
        id: "inst-iitb",
        name: "Indian Institute of Technology Bombay (IITB)",
        slug: "iit-bombay",
        code: "IITB",
        type: "University",
        country: "India",
        state: "Maharashtra",
        city: "Mumbai",
        website_url: "https://iitb.ac.in",
        domain_email_suffix: "iitb.ac.in",
        accreditation: "Institute of Eminence (IoE)",
        verification_status: "verified",
        tier: "Platinum",
        contact_person_name: "Prof. Milind Atrey",
        contact_person_email: "dean.rnd@iitb.ac.in",
        contact_person_phone: "+91 22 2576 7030",
        departments: [
          "Computer Science & Engineering",
          "Aerospace Engineering",
          "Centre for Machine Intelligence and Data Science",
          "Chemical Engineering",
        ],
        active_scholars_count: 18,
        active_internships_count: 6,
        created_at: now,
        updated_at: now,
      },
      {
        id: "inst-tifr",
        name: "Tata Institute of Fundamental Research (TIFR)",
        slug: "tifr-mumbai",
        code: "TIFR",
        type: "Research Institute",
        country: "India",
        state: "Maharashtra",
        city: "Mumbai",
        website_url: "https://tifr.res.in",
        domain_email_suffix: "tifr.res.in",
        accreditation: "Deemed University, DAE Autonomous",
        verification_status: "verified",
        tier: "Gold",
        contact_person_name: "Prof. S. Bhattacharya",
        contact_person_email: "academics@tifr.res.in",
        contact_person_phone: "+91 22 2278 2000",
        departments: [
          "School of Natural Sciences",
          "Department of Condensed Matter Physics",
          "School of Technology & Computer Science",
        ],
        active_scholars_count: 12,
        active_internships_count: 4,
        created_at: now,
        updated_at: now,
      },
      {
        id: "inst-aiims",
        name: "All India Institute of Medical Sciences (AIIMS)",
        slug: "aiims-new-delhi",
        code: "AIIMS",
        type: "Research Institute",
        country: "India",
        state: "Delhi",
        city: "New Delhi",
        website_url: "https://aiims.edu",
        domain_email_suffix: "aiims.edu",
        accreditation: "Institute of National Importance",
        verification_status: "verified",
        tier: "Platinum",
        contact_person_name: "Dr. Rama Kant",
        contact_person_email: "research@aiims.edu",
        contact_person_phone: "+91 11 2658 8500",
        departments: [
          "Department of Radiodiagnosis",
          "Department of Pharmacology & Clinical Research",
          "Department of Pathology & Genomics",
        ],
        active_scholars_count: 15,
        active_internships_count: 5,
        created_at: now,
        updated_at: now,
      },
      {
        id: "inst-nlsiu",
        name: "National Law School of India University (NLSIU)",
        slug: "nlsiu-bengaluru",
        code: "NLSIU",
        type: "University",
        country: "India",
        state: "Karnataka",
        city: "Bengaluru",
        website_url: "https://nls.ac.in",
        domain_email_suffix: "nls.ac.in",
        accreditation: "National Law University, NIRF Law #1",
        verification_status: "verified",
        tier: "Gold",
        contact_person_name: "Prof. Sudhir Krishnaswamy",
        contact_person_email: "registrar@nls.ac.in",
        contact_person_phone: "+91 80 2321 3160",
        departments: [
          "Centre for Intellectual Property Research and Advocacy",
          "Centre for Cyber Laws and Digital Forensics",
        ],
        active_scholars_count: 9,
        active_internships_count: 3,
        created_at: now,
        updated_at: now,
      },
    ];

    store.institutions.push(...premierInstitutions);
    mutated = true;
  }

  // Ensure verified badges and category records for scholars
  for (const scholar of store.phd_scholar_profiles) {
    if (!scholar.verified_badges || scholar.verified_badges.length === 0) {
      scholar.verified_badges = [
        "Identity Verified",
        "Institutional Affiliation",
        "Doctoral Candidacy",
        "Academic Qualifications",
        "Research Record",
      ];
      mutated = true;
    }
    if (!scholar.verification_categories) {
      scholar.verification_categories = {
        identity: { status: "Verified", reviewed_at: now, reviewed_by: "usr-admin-1", notes: "National ID / Passport verified" },
        qualification: { status: "Verified", reviewed_at: now, reviewed_by: "usr-admin-1", notes: "Master's degree transcript verified" },
        institution: { status: "Verified", reviewed_at: now, reviewed_by: "usr-admin-1", notes: "Institutional domain email & faculty endorsement verified" },
        phd_status: { status: "Verified", reviewed_at: now, reviewed_by: "usr-admin-1", notes: "Doctoral registration certificate verified" },
        research_profile: { status: "Verified", reviewed_at: now, reviewed_by: "usr-admin-1", notes: "ORCID & Google Scholar records cross-referenced" },
      };
      mutated = true;
    }

    if (!scholar.institution_id) {
      if (scholar.university_institution.toLowerCase().includes("iisc")) scholar.institution_id = "inst-iisc";
      else if (scholar.university_institution.toLowerCase().includes("iit")) scholar.institution_id = "inst-iitb";
      else if (scholar.university_institution.toLowerCase().includes("tifr")) scholar.institution_id = "inst-tifr";
      else if (scholar.university_institution.toLowerCase().includes("aiims")) scholar.institution_id = "inst-aiims";
      else if (scholar.university_institution.toLowerCase().includes("nls")) scholar.institution_id = "inst-nlsiu";
      if (scholar.institution_id) mutated = true;
    }
  }

  // Seed sample Researcher Verification Requests if empty
  if (store.researcher_verifications.length === 0) {
    const verifiedScholars = store.phd_scholar_profiles.slice(0, 3);
    for (const sc of verifiedScholars) {
      store.researcher_verifications.push(
        {
          id: `vreq-${sc.id}-inst`,
          scholar_profile_id: sc.id,
          profile_id: sc.profile_id,
          category: "institution",
          document_type: "Institutional ID Card",
          document_name: "Institute_ID_Card.pdf",
          document_url: "/sample-documents/institution-id-sample.pdf",
          document_number: "INST-2024-DOC",
          notes: "Official institutional identification endorsed by academic registrar.",
          status: "Verified",
          admin_feedback: "Verified against institutional registry.",
          reviewed_by: "usr-admin-1",
          reviewed_at: now,
          created_at: sc.created_at || now,
          updated_at: now,
        },
        {
          id: `vreq-${sc.id}-phd`,
          scholar_profile_id: sc.id,
          profile_id: sc.profile_id,
          category: "phd_status",
          document_type: "Doctoral Candidacy Letter",
          document_name: "PhD_Registration_Certificate.pdf",
          document_url: "/sample-documents/phd-candidacy-sample.pdf",
          document_number: "PHD-REG-9912",
          notes: "Formal doctoral admission and registration letter.",
          status: "Verified",
          admin_feedback: "Candidacy confirmed.",
          reviewed_by: "usr-admin-1",
          reviewed_at: now,
          created_at: sc.created_at || now,
          updated_at: now,
        }
      );
    }
    mutated = true;
  }

  // Ensure Research Passports exist for key profiles
  if (store.research_passports.length === 0) {
    const scholar1 = store.phd_scholar_profiles.find((s) => s.id === "sch-1");
    if (scholar1) {
      store.research_passports.push({
        id: "pass-sch-1",
        profile_id: scholar1.profile_id,
        slug: "ananya-raghavan",
        headline: "Doctoral Researcher in Machine Learning & Mechanistic Interpretability | IISc Bengaluru",
        bio: scholar1.biography,
        research_domains: ["Engineering", "Science", "Artificial Intelligence"],
        skills: scholar1.technical_skills,
        primary_affiliation: scholar1.university_institution,
        orcid: scholar1.orcid_id,
        google_scholar_id: scholar1.google_scholar_url,
        visibility: "public",
        verified_status: "fully_verified",
        experiences: [
          {
            id: "exp-1",
            role: "Doctoral Fellow & Research Lead",
            organization: "Indian Institute of Science (IISc), Bengaluru",
            department: "Computational and Data Sciences",
            start_date: "2022-08-01",
            current: true,
            description: "Directing experiments on concept bottlenecks and sparse activations in large transformer vision-language architectures.",
          },
          {
            id: "exp-2",
            role: "Research Intern",
            organization: "Microsoft Research India",
            department: "Applied Sciences Group",
            start_date: "2021-05-01",
            end_date: "2021-11-30",
            current: false,
            description: "Constructed low-latency neural tokenizers for multilingual document understanding.",
          },
        ],
        publications: [
          {
            id: "ppub-1",
            title: "Sparse Concept Bottlenecks for Verifiable Multimodal Scientific Reasoning",
            venue: "NeurIPS 2025",
            year: 2025,
            doi: "10.5555/neurips.2025.0192",
            citations_count: 42,
          },
          {
            id: "ppub-2",
            title: "Equivariant Graph Transformers for Molecular Property Prediction",
            venue: "ICML 2024 Workshop",
            year: 2024,
            doi: "10.5555/icml.2024.0881",
            citations_count: 28,
          },
        ],
        achievements: [
          {
            id: "ach-1",
            title: "Prime Minister's Research Fellowship (PMRF)",
            issuer: "Ministry of Education, Government of India",
            year: 2022,
            description: "Awarded top national fellowship for high-impact doctoral research in AI and computing systems.",
          },
          {
            id: "ach-2",
            title: "Best Graduate Student Paper Award",
            issuer: "Indian Institute of Science",
            year: 2025,
            description: "Honored for breakthrough research in mechanistic model interpretability.",
          },
        ],
        metrics: {
          collaborations_count: 14,
          projects_completed: 6,
          mentorship_hours: 180,
          endorsements_count: 36,
        },
        created_at: now,
        updated_at: now,
      });
      mutated = true;
    }

    const student1 = store.student_profiles.find((s) => s.id === "stu-1");
    if (student1) {
      store.research_passports.push({
        id: "pass-stu-1",
        profile_id: student1.profile_id,
        slug: "aarav-sharma",
        headline: "Undergraduate Researcher in Computer Vision & Neural Systems | NITK Surathkal",
        bio: student1.bio || "Motivated undergraduate researcher focused on multimodal learning, transformer circuit analysis, and scalable PyTorch implementations.",
        research_domains: ["Engineering", "Artificial Intelligence"],
        skills: student1.skills,
        primary_affiliation: student1.college_university,
        visibility: "public",
        verified_status: "partially_verified",
        experiences: [
          {
            id: "exp-stu-1",
            role: "Undergraduate Research Assistant",
            organization: "NITK Surathkal Systems & Signal Lab",
            department: "Computer Science",
            start_date: "2024-01-15",
            current: true,
            description: "Trained Vision Transformer baselines and authored reproducible PyTorch evaluation benchmarks.",
          },
        ],
        publications: [],
        achievements: [
          {
            id: "ach-stu-1",
            title: "National Smart India Hackathon Finalist",
            issuer: "AICTE & MoE",
            year: 2024,
            description: "Built automated disaster response satellite image segmentation pipeline.",
          },
        ],
        metrics: {
          collaborations_count: 3,
          projects_completed: 4,
          mentorship_hours: 45,
          endorsements_count: 8,
        },
        created_at: now,
        updated_at: now,
      });
      mutated = true;
    }
  }

  // Ensure sample project milestones for active applications
  if (store.project_milestones.length === 0) {
    const app1 = store.internship_applications.find((a) => a.id === "app-1");
    if (app1) {
      store.project_milestones.push(
        {
          id: "mile-1",
          application_id: app1.id,
          internship_id: app1.internship_id,
          student_profile_id: app1.student_profile_id,
          scholar_profile_id: app1.scholar_profile_id,
          title: "Literature Review & Benchmark Reproduction",
          description: "Complete replication of baseline vision transformer attention attribution on ImageNet-1K.",
          due_date: new Date(Date.now() + 86400000 * 14).toISOString(),
          status: "in_progress",
          deliverable_notes: "Completed setup of PyTorch environment and confirmed checkpoint reproduction.",
          created_at: now,
          updated_at: now,
        },
        {
          id: "mile-2",
          application_id: app1.id,
          internship_id: app1.internship_id,
          student_profile_id: app1.student_profile_id,
          scholar_profile_id: app1.scholar_profile_id,
          title: "Sparse Activation Patching Implementation",
          description: "Author modular PyTorch activation hooks to extract and intervene on intermediate residual stream features.",
          due_date: new Date(Date.now() + 86400000 * 30).toISOString(),
          status: "pending",
          created_at: now,
          updated_at: now,
        }
      );
      mutated = true;
    }
  }

  // Ensure opportunities have opportunity_type and is_paid defaults
  for (const int of store.internships) {
    if (!int.opportunity_type) {
      int.opportunity_type = "Research Internship";
      mutated = true;
    }
    if (int.is_paid === undefined) {
      int.is_paid = !int.stipend.toLowerCase().includes("unpaid") && !int.stipend.toLowerCase().includes("academic credit");
      mutated = true;
    }
    if (!int.objectives || int.objectives.length === 0) {
      int.objectives = [
        "Rigorous formulation of research hypothesis",
        "Implementation and benchmarking of baseline architectures",
        "Preparation of co-authored findings for conference submission",
      ];
      mutated = true;
    }
    if (!int.deliverables || int.deliverables.length === 0) {
      int.deliverables = [
        "Well-documented code repository and reproducible environment files",
        "Weekly experimental logs and ablation study metrics",
        "Final manuscript draft or technical report",
      ];
      mutated = true;
    }
  }

  return mutated;
}

function ensureDbMigrations(store: DatabaseStore): DatabaseStore {
  const now = new Date().toISOString();
  let mutated = false;

  if (ensureUpgradeCollections(store, now)) {
    mutated = true;
  }

  if (!Array.isArray(store.subscription_plans) || store.subscription_plans.length === 0) {
    store.subscription_plans = createDefaultSubscriptionPlans(now);
    mutated = true;
  }

  if (!Array.isArray(store.user_subscriptions)) {
    store.user_subscriptions = [];
    mutated = true;
  }

  if (!Array.isArray(store.subscription_transactions)) {
    store.subscription_transactions = [];
    mutated = true;
  }

  if (!Array.isArray(store.scholar_contact_requests)) {
    store.scholar_contact_requests = [];
    mutated = true;
  }

  // Assessment Center additive collections (zero mutation of existing collections)
  if (!Array.isArray(store.assessments)) {
    store.assessments = [];
    mutated = true;
  }
  if (!Array.isArray(store.assessment_versions)) {
    store.assessment_versions = [];
    mutated = true;
  }
  if (!Array.isArray(store.assessment_sections)) {
    store.assessment_sections = [];
    mutated = true;
  }
  if (!Array.isArray(store.assessment_questions)) {
    store.assessment_questions = [];
    mutated = true;
  }
  if (!Array.isArray(store.assessment_options)) {
    store.assessment_options = [];
    mutated = true;
  }
  if (!Array.isArray(store.assessment_assignments)) {
    store.assessment_assignments = [];
    mutated = true;
  }
  if (!Array.isArray(store.assessment_attempts)) {
    store.assessment_attempts = [];
    mutated = true;
  }
  if (!Array.isArray(store.assessment_answers)) {
    store.assessment_answers = [];
    mutated = true;
  }
  if (!Array.isArray(store.assessment_events)) {
    store.assessment_events = [];
    mutated = true;
  }
  if (!Array.isArray(store.assessment_results)) {
    store.assessment_results = [];
    mutated = true;
  }
  if (!Array.isArray(store.assessment_reviews)) {
    store.assessment_reviews = [];
    mutated = true;
  }
  if (!Array.isArray(store.assessment_question_bank)) {
    store.assessment_question_bank = [];
    mutated = true;
  }

  if (store.website_settings) {
    if (store.website_settings.enable_premium_system === undefined) {
      store.website_settings.enable_premium_system = true;
      mutated = true;
    }
    if (store.website_settings.free_scholar_limit === undefined) {
      store.website_settings.free_scholar_limit = 5;
      mutated = true;
    }
  }

  if (ensureAdditionalApprovedScholars(store, now)) {
    mutated = true;
  }

  if (migrateLegacyStudentProjects(store, now)) {
    mutated = true;
  }

  // Ensure Admin profile reflects environment variables (STARSKY_ADMIN_EMAIL / STARSKY_ADMIN_PASSWORD)
  if (ensureAdminBootstrapped(store)) {
    mutated = true;
  }

  // Automatically expire any active subscription whose expiry_date has passed
  const nowMs = Date.now();
  for (const sub of store.user_subscriptions) {
    if (sub.status === "active" && new Date(sub.expiry_date).getTime() <= nowMs) {
      sub.status = "expired";
      sub.updated_at = now;
      mutated = true;
    }
  }

  if (mutated) {
    writeDb(store);
  }

  return store;
}

// High-performance in-memory coherent cache keyed by file stats (mtimeMs + size + ctimeMs).
// Eliminates redundant 1.1 MB synchronous disk reads, JSON parses, and migration scans on every API call
// while immediately detecting any external file overwrite or rollback.
interface DbMemoryCache {
  store: DatabaseStore;
  mtimeMs: number;
  ctimeMs: number;
  size: number;
}
let _dbCache: DbMemoryCache | null = null;

export function invalidateDbCache(): void {
  _dbCache = null;
}

// Serialized async write queue to prevent lost updates under concurrent requests
// (e.g., concurrent exam starts, autosaves, submissions, or publishes).
let _dbMutationQueue: Promise<unknown> = Promise.resolve();

export async function withDbLock<T>(fn: () => Promise<T> | T): Promise<T> {
  const prev = _dbMutationQueue;
  let release!: () => void;
  _dbMutationQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
  }
}

export function readDb(): DatabaseStore {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = ensureDbMigrations(createInitialSeed());
    writeDb(initial);
    return initial;
  }

  // Fast path: stat check (~0.02ms) vs reading & parsing 1.1 MB JSON (~15-30ms)
  try {
    const st = fs.statSync(DB_FILE);
    if (
      _dbCache &&
      _dbCache.mtimeMs === st.mtimeMs &&
      _dbCache.ctimeMs === st.ctimeMs &&
      _dbCache.size === st.size
    ) {
      return _dbCache.store;
    }
  } catch {
    // Fall through to full read
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const raw = fs.readFileSync(DB_FILE, "utf-8");
      if (!raw || raw.trim().length === 0) {
        const delay = (attempt + 1) * 20;
        const waitUntil = Date.now() + delay;
        while (Date.now() < waitUntil) {}
        continue;
      }
      const parsed = JSON.parse(raw) as DatabaseStore;
      const migrated = ensureDbMigrations(parsed);
      try {
        const st = fs.statSync(DB_FILE);
        _dbCache = {
          store: migrated,
          mtimeMs: st.mtimeMs,
          ctimeMs: st.ctimeMs,
          size: st.size,
        };
      } catch {
        _dbCache = null;
      }
      return migrated;
    } catch {
      const delay = (attempt + 1) * 20;
      const waitUntil = Date.now() + delay;
      while (Date.now() < waitUntil) {}
    }
  }
  // If file exists and failed repeatedly, attempt reading backup or re-read once more
  try {
    const raw = fs.readFileSync(DB_FILE, "utf-8");
    const migrated = ensureDbMigrations(JSON.parse(raw) as DatabaseStore);
    try {
      const st = fs.statSync(DB_FILE);
      _dbCache = {
        store: migrated,
        mtimeMs: st.mtimeMs,
        ctimeMs: st.ctimeMs,
        size: st.size,
      };
    } catch {
      _dbCache = null;
    }
    return migrated;
  } catch {
    const initial = ensureDbMigrations(createInitialSeed());
    writeDb(initial);
    return initial;
  }
}

export function writeDb(store: DatabaseStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  // Compact JSON in production cuts file size ~35% and serialization CPU ~50%
  const serialized =
    process.env.NODE_ENV === "production"
      ? JSON.stringify(store)
      : JSON.stringify(store, null, 2);
  const tempPath = `${DB_FILE}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  try {
    fs.writeFileSync(tempPath, serialized, "utf-8");
    try {
      fs.renameSync(tempPath, DB_FILE);
    } catch {
      // On Windows rename can collide if another read handle is open
      fs.copyFileSync(tempPath, DB_FILE);
      try { fs.unlinkSync(tempPath); } catch {}
    }
  } catch {
    // Direct write fallback
    fs.writeFileSync(DB_FILE, serialized, "utf-8");
  }
  try {
    const st = fs.statSync(DB_FILE);
    _dbCache = {
      store,
      mtimeMs: st.mtimeMs,
      ctimeMs: st.ctimeMs,
      size: st.size,
    };
  } catch {
    _dbCache = null;
  }
}

export function createNotification(
  store: DatabaseStore,
  paramsOrRecipient:
    | {
        recipient_profile_id: string;
        title: string;
        message: string;
        type?: "info" | "success" | "warning" | "error";
        link_url?: string;
      }
    | string,
  titleArg?: string,
  messageArg?: string,
  typeArg?: "info" | "success" | "warning" | "error",
  linkUrlArg?: string
): NotificationItem {
  store.notifications = store.notifications || [];
  let recipient = "";
  let title = "";
  let message = "";
  let type: "info" | "success" | "warning" | "error" = "info";
  let link_url: string | undefined = undefined;

  if (typeof paramsOrRecipient === "object") {
    recipient = paramsOrRecipient.recipient_profile_id;
    title = paramsOrRecipient.title;
    message = paramsOrRecipient.message;
    type = paramsOrRecipient.type || "info";
    link_url = paramsOrRecipient.link_url;
  } else {
    recipient = paramsOrRecipient;
    title = titleArg || "";
    message = messageArg || "";
    type = typeArg || "info";
    link_url = linkUrlArg;
  }

  const item: NotificationItem = {
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    recipient_profile_id: recipient,
    title,
    message,
    type,
    link_url,
    is_read: false,
    created_at: new Date().toISOString(),
  };
  store.notifications.unshift(item);
  return item;
}

export function logActivity(
  store: DatabaseStore,
  paramsOrActorId:
    | {
        actor_profile_id?: string;
        actor_name: string;
        actor_role: AccountRole | "system" | "visitor";
        action: string;
        entity_type: string;
        entity_id?: string;
        details: string;
      }
    | string
    | undefined,
  actorNameArg?: string,
  actorRoleArg?: AccountRole | "system" | "visitor",
  actionArg?: string,
  entityTypeArg?: string,
  entityIdArg?: string,
  detailsArg?: string
): ActivityLog {
  store.activity_logs = store.activity_logs || [];
  let actor_profile_id: string | undefined = undefined;
  let actor_name = "";
  let actor_role: AccountRole | "system" | "visitor" = "system";
  let action = "";
  let entity_type = "";
  let entity_id: string | undefined = undefined;
  let details = "";

  if (typeof paramsOrActorId === "object" && paramsOrActorId !== null) {
    actor_profile_id = paramsOrActorId.actor_profile_id;
    actor_name = paramsOrActorId.actor_name;
    actor_role = paramsOrActorId.actor_role;
    action = paramsOrActorId.action;
    entity_type = paramsOrActorId.entity_type;
    entity_id = paramsOrActorId.entity_id;
    details = paramsOrActorId.details;
  } else {
    actor_profile_id = paramsOrActorId;
    actor_name = actorNameArg || "System";
    actor_role = actorRoleArg || "system";
    action = actionArg || "";
    entity_type = entityTypeArg || "";
    entity_id = entityIdArg;
    details = detailsArg || "";
  }

  const entry: ActivityLog = {
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    actor_profile_id,
    actor_name,
    actor_role,
    action,
    entity_type,
    entity_id,
    details,
    created_at: new Date().toISOString(),
  };
  store.activity_logs.unshift(entry);
  return entry;
}

export function sanitizePublicScholarProfile(profile: Profile): Profile {
  const { password_hash: _unused, ...safe } = profile;
  void _unused;
  return {
    ...safe,
    phone: "",
    email: "",
  };
}

export function getActiveStudentSubscription(
  db: DatabaseStore,
  studentUserId: string
): UserSubscription | null {
  const nowMs = Date.now();
  const matching = (db.user_subscriptions || [])
    .filter((s) => s.student_id === studentUserId)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const active = matching.find(
    (s) => s.status === "active" && new Date(s.expiry_date).getTime() > nowMs
  );
  if (active) return active;
  return matching[0] || null;
}

export function hasActivePremiumAccess(
  db: DatabaseStore,
  userProfileId?: string,
  userRole?: AccountRole
): boolean {
  if (db.website_settings && db.website_settings.enable_premium_system === false) {
    return true;
  }
  if (!userProfileId || !userRole) {
    return false;
  }
  if (
    userRole === "admin" ||
    userRole === "scholar" ||
    userRole === "faculty" ||
    userRole === "institution"
  ) {
    return true;
  }
  const nowMs = Date.now();
  return (db.user_subscriptions || []).some(
    (s) =>
      s.student_id === userProfileId &&
      s.status === "active" &&
      new Date(s.expiry_date).getTime() > nowMs
  );
}

export function getStudentProjects(db: DatabaseStore, studentProfileId: string): StudentProject[] {
  return (db.student_projects || []).filter((p) => p.student_id === studentProfileId);
}

export function getEnrichedScholars(
  onlyApproved = true,
  existingDb?: DatabaseStore
): EnrichedScholar[] {
  const db = existingDb || readDb();
  const profileById = new Map(db.profiles.map((p) => [p.id, p]));
  const domainById = new Map(db.academic_domains.map((d) => [d.id, d]));
  const specById = new Map(db.specializations.map((s) => [s.id, s]));

  const pubsByScholar = new Map<string, Publication[]>();
  for (const pub of db.publications) {
    const arr = pubsByScholar.get(pub.scholar_profile_id);
    if (arr) arr.push(pub);
    else pubsByScholar.set(pub.scholar_profile_id, [pub]);
  }

  const projectsByScholar = new Map<string, ResearchProject[]>();
  for (const proj of db.research_projects) {
    const arr = projectsByScholar.get(proj.scholar_profile_id);
    if (arr) arr.push(proj);
    else projectsByScholar.set(proj.scholar_profile_id, [proj]);
  }

  const internshipsByScholar = new Map<string, Internship[]>();
  for (const i of db.internships) {
    if (onlyApproved && (i.status !== "Open" || i.moderation_status !== "approved")) continue;
    const arr = internshipsByScholar.get(i.scholar_profile_id);
    if (arr) arr.push(i);
    else internshipsByScholar.set(i.scholar_profile_id, [i]);
  }

  const result: EnrichedScholar[] = [];
  for (const scholar of db.phd_scholar_profiles) {
    if (onlyApproved && scholar.verification_status !== "approved") continue;
    const rawProfile = profileById.get(scholar.profile_id);
    if (!rawProfile || rawProfile.status !== "active" || rawProfile.deleted_at) continue;
    const profile = onlyApproved
      ? sanitizePublicScholarProfile(rawProfile)
      : (sanitizeProfile(rawProfile) as Profile);
    result.push({
      scholar,
      profile,
      domain: domainById.get(scholar.domain_id),
      specializationObj: specById.get(scholar.specialization_id),
      publications: pubsByScholar.get(scholar.id) || [],
      projects: projectsByScholar.get(scholar.id) || [],
      internships: internshipsByScholar.get(scholar.id) || [],
    });
  }
  return result;
}

export function getEnrichedScholarById(scholarId: string, includeUnapproved = false): EnrichedScholar | null {
  const db = readDb();
  const scholar = db.phd_scholar_profiles.find((s) => s.id === scholarId);
  if (!scholar) return null;
  if (!includeUnapproved && scholar.verification_status !== "approved") return null;

  const rawProfile = db.profiles.find((p) => p.id === scholar.profile_id);
  if (!rawProfile || rawProfile.deleted_at) return null;
  const profile = includeUnapproved
    ? (sanitizeProfile(rawProfile) as Profile)
    : sanitizePublicScholarProfile(rawProfile);

  const domain = db.academic_domains.find((d) => d.id === scholar.domain_id);
  const specializationObj = db.specializations.find((sp) => sp.id === scholar.specialization_id);
  const publications = db.publications.filter((p) => p.scholar_profile_id === scholar.id);
  const projects = db.research_projects.filter((p) => p.scholar_profile_id === scholar.id);
  const internships = db.internships.filter(
    (i) =>
      i.scholar_profile_id === scholar.id &&
      (includeUnapproved || (i.status === "Open" && i.moderation_status === "approved"))
  );

  return {
    scholar,
    profile,
    domain,
    specializationObj,
    publications,
    projects,
    internships,
  };
}

export function getEffectiveTargetAudiences(internship: Internship): ("student" | "scholar" | "faculty")[] {
  if (Array.isArray(internship.target_audiences) && internship.target_audiences.length > 0) {
    return internship.target_audiences;
  }
  return ["student"];
}

export function isRoleEligibleForInternship(internship: Internship, role?: AccountRole): boolean {
  if (!role || role === "admin") return true;
  if (role === "institution") return false;
  const audiences = getEffectiveTargetAudiences(internship);
  return audiences.includes(role);
}

function buildVirtualInstitutionScholar(inst: Institution, owner?: Profile): PhdScholarProfile {
  return {
    id: `inst-provider-${inst.id}`,
    profile_id: inst.owner_profile_id || owner?.id || inst.id,
    university_institution: inst.name,
    department: inst.departments?.[0] || inst.type,
    designation: inst.type,
    research_field: inst.research_domains?.[0] || "Interdisciplinary Research",
    specialization: inst.departments?.[0] || inst.type,
    domain_id: "",
    specialization_id: "",
    enrollment_year: 2020,
    expected_completion_year: 2030,
    current_research_topic: inst.description || `${inst.name} Institutional Research Program`,
    biography: inst.description || `${inst.name} (${inst.city}, ${inst.country})`,
    education_summary: inst.accreditation || inst.type,
    research_interests: inst.research_domains || [],
    technical_skills: [],
    research_tools: [],
    certifications: [],
    google_scholar_url: "",
    orcid_id: "",
    linkedin_url: "",
    github_url: "",
    personal_website_url: inst.website_url || "",
    internship_availability: true,
    verification_status: inst.verification_status === "verified" ? "approved" : inst.verification_status === "rejected" ? "rejected" : "pending",
    institution_id: inst.id,
    profile_views: 0,
    is_featured: inst.verification_status === "verified",
    created_at: inst.created_at,
    updated_at: inst.updated_at,
  };
}

function buildVirtualInstitutionUser(inst: Institution, owner?: Profile): Profile {
  if (owner) {
    return {
      ...owner,
      full_name: inst.name,
      city: inst.city || owner.city,
      state: inst.state || owner.state,
      country: inst.country || owner.country,
    };
  }
  return {
    id: inst.owner_profile_id || `usr-inst-${inst.id}`,
    email: inst.contact_person_email || "",
    full_name: inst.name,
    avatar_url: inst.logo_url || "https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=400&q=80",
    phone: inst.contact_person_phone || "",
    country: inst.country || "India",
    state: inst.state || "",
    city: inst.city || "",
    role: "institution",
    status: "active",
    email_verified: true,
    onboarding_completed: true,
    created_at: inst.created_at,
    updated_at: inst.updated_at,
  };
}

export function getEnrichedInternships(
  onlyPublic = true,
  existingDb?: DatabaseStore
): EnrichedInternship[] {
  const db = existingDb || readDb();
  const profileById = new Map(db.profiles.map((p) => [p.id, p]));
  const scholarById = new Map(db.phd_scholar_profiles.map((s) => [s.id, s]));
  const domainById = new Map(db.academic_domains.map((d) => [d.id, d]));
  const specById = new Map(db.specializations.map((s) => [s.id, s]));
  const instById = new Map((db.institutions || []).map((ins) => [ins.id, ins]));

  const result: EnrichedInternship[] = [];
  for (const internship of db.internships) {
    if (onlyPublic && (internship.status !== "Open" || internship.moderation_status !== "approved")) {
      continue;
    }
    const normalizedInternship: Internship = {
      ...internship,
      target_audiences: getEffectiveTargetAudiences(internship),
    };
    const domain = domainById.get(internship.domain_id);
    const specialization = specById.get(internship.specialization_id);

    // Institutional opportunity
    if (internship.provider_type === "institution" || internship.institution_id) {
      const inst = internship.institution_id ? instById.get(internship.institution_id) : undefined;
      if (!inst) continue;
      const rawOwner = inst.owner_profile_id ? profileById.get(inst.owner_profile_id) : undefined;
      if (rawOwner && (rawOwner.status !== "active" || rawOwner.deleted_at)) continue;
      if (onlyPublic && inst.verification_status === "rejected") continue;

      const virtualScholar = buildVirtualInstitutionScholar(inst, rawOwner);
      const virtualUserRaw = buildVirtualInstitutionUser(inst, rawOwner);
      const scholarUser = onlyPublic
        ? sanitizePublicScholarProfile(virtualUserRaw)
        : (sanitizeProfile(virtualUserRaw) as Profile);

      result.push({
        internship: { ...normalizedInternship, provider_type: "institution" as const },
        scholar: virtualScholar,
        scholarUser,
        providerType: "institution" as const,
        institution: inst,
        domain,
        specialization,
      });
      continue;
    }

    // PhD Scholar or Faculty opportunity
    const scholar = scholarById.get(internship.scholar_profile_id);
    const rawUser = scholar ? profileById.get(scholar.profile_id) : undefined;
    if (!scholar || !rawUser || rawUser.status !== "active" || rawUser.deleted_at) {
      continue;
    }
    if (onlyPublic && scholar.verification_status !== "approved") {
      continue;
    }

    const providerType: "scholar" | "faculty" =
      internship.provider_type === "faculty" || rawUser.role === "faculty"
        ? "faculty"
        : "scholar";
    const scholarUser = onlyPublic
      ? sanitizePublicScholarProfile(rawUser)
      : (sanitizeProfile(rawUser) as Profile);

    result.push({
      internship: { ...normalizedInternship, provider_type: providerType },
      scholar,
      scholarUser,
      providerType,
      domain,
      specialization,
    });
  }
  return result;
}

export function getEnrichedApplications(existingDb?: DatabaseStore): EnrichedApplication[] {
  const db = existingDb || readDb();
  const profileById = new Map(db.profiles.map((p) => [p.id, p]));
  const internshipById = new Map(db.internships.map((i) => [i.id, i]));
  const scholarById = new Map(db.phd_scholar_profiles.map((s) => [s.id, s]));
  const studentById = new Map(db.student_profiles.map((st) => [st.id, st]));
  const instById = new Map((db.institutions || []).map((ins) => [ins.id, ins]));

  const result: EnrichedApplication[] = [];
  for (const application of db.internship_applications) {
    const internship = internshipById.get(application.internship_id);
    if (!internship) continue;

    let scholar = scholarById.get(application.scholar_profile_id);
    const scholarProfileId = scholar?.profile_id;
    let rawScholarUser = scholarProfileId ? profileById.get(scholarProfileId) : undefined;
    let institution: Institution | undefined = undefined;

    if (internship.provider_type === "institution" || internship.institution_id || application.institution_id) {
      const instId = application.institution_id || internship.institution_id;
      institution = instId ? instById.get(instId) : undefined;
      if (institution) {
        const ownerId = institution.owner_profile_id;
        const owner = ownerId ? profileById.get(ownerId) : undefined;
        scholar = scholar || buildVirtualInstitutionScholar(institution, owner);
        rawScholarUser = rawScholarUser || buildVirtualInstitutionUser(institution, owner);
      }
    }

    const scholarUser = rawScholarUser
      ? (sanitizeProfile(rawScholarUser) as Profile)
      : (undefined as unknown as Profile);

    let student = studentById.get(application.student_profile_id);
    const rawStudentUser = student
      ? profileById.get(student.profile_id)
      : application.applicant_profile_id
      ? profileById.get(application.applicant_profile_id)
      : undefined;

    if (!student && rawStudentUser) {
      student = {
        id: application.student_profile_id || `applicant-${rawStudentUser.id}`,
        profile_id: rawStudentUser.id,
        college_university: application.college_university,
        degree: application.degree,
        department: application.department,
        current_year_semester: application.current_academic_year,
        graduation_year: new Date().getFullYear(),
        academic_interests: application.research_interests || [],
        preferred_domains: [],
        skills: application.technical_skills || [],
        programming_languages: [],
        previous_projects: application.relevant_experience || "",
        research_experience: application.relevant_experience || "",
        certifications: [],
        resume_url: application.resume_url || "",
        linkedin_url: application.linkedin_url || "",
        github_url: "",
        portfolio_url: application.portfolio_url || "",
        bio: "",
        created_at: application.submitted_at,
        updated_at: application.updated_at,
      };
    }

    const studentUser = rawStudentUser
      ? (sanitizeProfile(rawStudentUser) as Profile)
      : (undefined as unknown as Profile);

    if (!scholar || !student) continue;

    result.push({
      application,
      internship,
      scholar,
      scholarUser,
      institution,
      student,
      studentUser,
    });
  }
  return result;
}

export function getStudentApplicationMap(
  userId?: string,
  existingDb?: DatabaseStore
): Record<string, EnrichedApplication> {
  if (!userId) return {};
  const db = existingDb || readDb();
  const student = db.student_profiles.find((s) => s.profile_id === userId);

  const allEnriched = getEnrichedApplications(db).filter(
    (item) =>
      (student && item.application.student_profile_id === student.id) ||
      item.application.applicant_profile_id === userId
  );

  const map: Record<string, EnrichedApplication> = {};
  for (const item of allEnriched) {
    const safeItem: EnrichedApplication = {
      ...item,
      scholarUser: item.scholarUser ? sanitizePublicScholarProfile(item.scholarUser) : item.scholarUser,
      application: {
        ...item.application,
        scholar_private_notes: "",
      },
    };
    const intId = item.application.internship_id;
    const existing = map[intId];
    if (!existing) {
      map[intId] = safeItem;
    } else if (
      existing.application.status === "Withdrawn" &&
      safeItem.application.status !== "Withdrawn"
    ) {
      map[intId] = safeItem;
    }
  }
  return map;
}

export function getEnrichedInternshipById(
  internshipId: string,
  onlyPublic = true
): EnrichedInternship | null {
  const all = getEnrichedInternships(onlyPublic);
  return all.find((item) => item.internship.id === internshipId) || null;
}

export function sanitizeProfile(profile: Profile): Omit<Profile, "password_hash"> {
  const { password_hash: _unused, ...safe } = profile;
  void _unused;
  return safe;
}

export function getResearchPassport(idOrSlugOrProfileId: string): ResearchPassport | null {
  const db = readDb();
  return (
    db.research_passports.find(
      (p) =>
        p.id === idOrSlugOrProfileId ||
        p.slug === idOrSlugOrProfileId ||
        p.profile_id === idOrSlugOrProfileId
    ) || null
  );
}

export function getResearcherVerifications(scholarProfileId?: string): ResearcherVerificationRequest[] {
  const db = readDb();
  if (scholarProfileId) {
    return db.researcher_verifications.filter(
      (v) => v.scholar_profile_id === scholarProfileId || v.profile_id === scholarProfileId
    );
  }
  return db.researcher_verifications;
}

export function getProjectMilestones(applicationId?: string): ProjectMilestone[] {
  const db = readDb();
  if (applicationId) {
    return db.project_milestones.filter((m) => m.application_id === applicationId);
  }
  return db.project_milestones;
}

export function getInstitutions(): Institution[] {
  const db = readDb();
  return db.institutions;
}

export function getInstitutionBySlug(slug: string): Institution | null {
  const db = readDb();
  return db.institutions.find((i) => i.slug === slug || i.id === slug) || null;
}

export function getKnowledgeCategories(): KnowledgeCategory[] {
  const db = readDb();
  return db.knowledge_categories.sort((a, b) => a.display_order - b.display_order);
}

export function getKnowledgeArticles(categorySlug?: string, featuredOnly?: boolean): KnowledgeArticle[] {
  const db = readDb();
  let list = db.knowledge_articles.filter((a) => a.status === "published");
  if (categorySlug && categorySlug !== "all") {
    list = list.filter((a) => a.category_slug === categorySlug);
  }
  if (featuredOnly) {
    list = list.filter((a) => a.is_featured);
  }
  return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export function getKnowledgeArticleBySlug(slug: string): KnowledgeArticle | null {
  const db = readDb();
  return (
    db.knowledge_articles.find(
      (a) => (a.slug === slug || a.id === slug) && a.status === "published"
    ) || null
  );
}

export function getSuccessStories(onlyPublished = true, featuredOnly = false): SuccessStory[] {
  const db = readDb();
  let list = db.success_stories || [];
  if (onlyPublished) {
    list = list.filter((s) => s.status === "published");
  }
  if (featuredOnly) {
    list = list.filter((s) => s.is_featured);
  }
  return list.sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0) || new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export function getSuccessStoryBySlug(slug: string): SuccessStory | null {
  const db = readDb();
  const list = db.success_stories || [];
  return list.find((s) => (s.slug === slug || s.id === slug) && s.status === "published") || null;
}



