/**
 * data.js
 * -------
 * Holds the default SkillSwap dataset used the first time a visitor opens the
 * app (or after clicking "Reset Demo Data" in Settings).
 *
 * Notice how the skills and availabilities are intentionally varied so our
 * rule-based matching algorithm produces realistic 100%, partial, and low
 * compatibility scores without any randomness.
 */

export const SKILL_CATEGORIES = [
  {
    name: "Programming",
    description: "Systems languages, problem solving, and applied scripting.",
    skills: ["C++", "Python", "Java", "DSA Basics", "Data Structures and Algorithms"]
  },
  {
    name: "Web & AI",
    description: "Frontend fundamentals, full-stack projects, and machine learning.",
    skills: ["HTML", "CSS", "Web Development", "Machine Learning"]
  },
  {
    name: "Design",
    description: "Interface craft, prototyping workflows, and visual systems.",
    skills: ["UI/UX Design", "Figma", "Graphic Design"]
  },
  {
    name: "Media",
    description: "Storytelling through motion, camera composition, and edits.",
    skills: ["Video Editing", "Photography"]
  },
  {
    name: "Communication",
    description: "Clear presenting, technical writing, and audience growth.",
    skills: ["Public Speaking", "Content Writing", "Digital Marketing"]
  },
  {
    name: "Business & Data",
    description: "Spreadsheet modeling, dashboards, and campus analytics.",
    skills: ["Excel"]
  }
];

export const ALL_SKILLS = SKILL_CATEGORIES.flatMap((category) => category.skills);

export const AVAILABILITY_OPTIONS = [
  "Weekday Evenings",
  "Weekday Afternoons",
  "Weekend Mornings",
  "Weekend Afternoons"
];

export const LEARNING_MODES = ["Online", "In-Person (Campus)", "Hybrid"];

/**
 * Helper to look up which category a skill belongs to.
 */
export function getCategoryForSkill(skillName) {
  const normalized = skillName.trim().toLowerCase();
  const match = SKILL_CATEGORIES.find((cat) =>
    cat.skills.some((skill) => skill.toLowerCase() === normalized)
  );
  return match ? match.name : "General";
}

/**
 * Achievement badge rules. Every badge is unlocked strictly from real user
 * activity stored in LocalStorage — never assigned randomly.
 */
export const BADGE_DEFINITIONS = [
  {
    id: "first-exchange",
    title: "First Exchange",
    description: "Complete your first peer-to-peer skill exchange session.",
    check: (metrics) => metrics.completedExchanges >= 1
  },
  {
    id: "knowledge-sharer",
    title: "Knowledge Sharer",
    description: "Teach at least 2 completed sessions to fellow students.",
    check: (metrics) => metrics.sessionsTaught >= 2
  },
  {
    id: "quick-learner",
    title: "Quick Learner",
    description: "Complete 2 or more learning sessions with peers.",
    check: (metrics) => metrics.sessionsLearned >= 2
  },
  {
    id: "community-contributor",
    title: "Community Contributor",
    description: "Earn 70 or more total lifetime SkillSwap credits.",
    check: (metrics) => metrics.totalCreditsEarned >= 70
  },
  {
    id: "skill-master",
    title: "Skill Master",
    description: "Complete 5 exchanges with a rating of 4.5 or higher.",
    check: (metrics) => metrics.completedExchanges >= 5 && metrics.rating >= 4.5
  },
  {
    id: "trusted-peer",
    title: "Trusted Peer",
    description: "Receive at least 2 peer reviews on your profile.",
    check: (metrics) => metrics.reviewCount >= 2
  }
];

/**
 * Creates a fresh copy of the default application state so mutating the live
 * state never accidentally modifies the template constants.
 */
export function createInitialState() {
  const students = [
    {
      id: "stu-atharva",
      name: "Atharva",
      course: "B.Tech Computer Science",
      year: "2nd Year",
      bio: "Focused on algorithms and clean frontend markup. Looking to sharpen visual design, prototyping, and video storytelling skills.",
      avatar: "./src/assets/images/avatar_atharva_1798391466076.jpg",
      tone: 0,
      skillsTeach: ["C++", "DSA Basics", "HTML", "CSS"],
      skillsLearn: ["UI/UX Design", "Figma", "Video Editing"],
      availability: ["Weekday Evenings", "Weekend Mornings"],
      learningMode: "Hybrid",
      credits: 55,
      totalCreditsEarned: 60,
      completedExchanges: 2,
      sessionsTaught: 1,
      sessionsLearned: 1,
      rating: 4.8,
      reviews: [
        {
          id: "rev-init-1",
          fromId: "stu-ananya",
          fromName: "Ananya Deshmukh",
          rating: 5,
          comment: "Atharva explained C++ pointers and recursion with crystal-clear whiteboard examples.",
          date: "2026-12-18"
        }
      ]
    },
    {
      id: "stu-ananya",
      name: "Ananya Deshmukh",
      course: "B.Des Interaction Design",
      year: "3rd Year",
      bio: "Product design student building accessible campus apps. Trying to strengthen C++ fundamentals for technical interviews.",
      avatar: "./src/assets/images/avatar_ananya_1798391465176.jpg",
      tone: 1,
      skillsTeach: ["UI/UX Design", "Figma", "Graphic Design"],
      skillsLearn: ["C++", "DSA Basics", "HTML"],
      availability: ["Weekday Evenings", "Weekend Mornings"],
      learningMode: "Hybrid",
      credits: 80,
      totalCreditsEarned: 95,
      completedExchanges: 5,
      sessionsTaught: 4,
      sessionsLearned: 1,
      rating: 4.9,
      reviews: [
        {
          id: "rev-ananya-1",
          fromId: "stu-atharva",
          fromName: "Atharva",
          rating: 5,
          comment: "Great eye for spacing and component hierarchy in Figma. Learned auto-layout in one session.",
          date: "2026-12-19"
        },
        {
          id: "rev-ananya-2",
          fromId: "stu-rohan",
          fromName: "Rohan Kulkarni",
          rating: 4.8,
          comment: "Patient and very structured when walking through design critiques.",
          date: "2026-12-10"
        }
      ]
    },
    {
      id: "stu-rohan",
      name: "Rohan Kulkarni",
      course: "B.Tech Information Technology",
      year: "3rd Year",
      bio: "Backend-leaning student who enjoys Python, ML notebooks, and clean APIs. Excited to practice UI/UX and public speaking.",
      avatar: "./src/assets/images/avatar_rohan_1798391467033.jpg",
      tone: 2,
      skillsTeach: ["Python", "Machine Learning", "Data Structures and Algorithms"],
      skillsLearn: ["UI/UX Design", "Public Speaking", "CSS"],
      availability: ["Weekday Evenings", "Weekend Afternoons"],
      learningMode: "Online",
      credits: 70,
      totalCreditsEarned: 85,
      completedExchanges: 4,
      sessionsTaught: 3,
      sessionsLearned: 1,
      rating: 4.7,
      reviews: [
        {
          id: "rev-rohan-1",
          fromId: "stu-priya",
          fromName: "Priya Nair",
          rating: 4.7,
          comment: "Walked me through pandas data cleaning without rushing a single step.",
          date: "2026-12-14"
        }
      ]
    },
    {
      id: "stu-meera",
      name: "Meera Joshi",
      course: "B.A. Media & Communication",
      year: "2nd Year",
      bio: "Campus documentary editor and photographer. Hoping to learn HTML, CSS, and simple web development to launch my portfolio.",
      avatar: "./src/assets/images/avatar_meera_1798391466239.jpg",
      tone: 3,
      skillsTeach: ["Video Editing", "Photography", "Content Writing"],
      skillsLearn: ["HTML", "CSS", "Web Development"],
      availability: ["Weekday Evenings", "Weekend Afternoons"],
      learningMode: "In-Person (Campus)",
      credits: 75,
      totalCreditsEarned: 90,
      completedExchanges: 4,
      sessionsTaught: 4,
      sessionsLearned: 0,
      rating: 4.9,
      reviews: [
        {
          id: "rev-meera-1",
          fromId: "stu-kabir",
          fromName: "Kabir Mehta",
          rating: 5,
          comment: "Learned timeline pacing and color balance tips that instantly improved my reel.",
          date: "2026-12-12"
        }
      ]
    },
    {
      id: "stu-kabir",
      name: "Kabir Mehta",
      course: "B.Tech Computer Engineering",
      year: "4th Year",
      bio: "Full-stack builder helping juniors ship clean portfolio sites. Currently looking to level up video editing and Figma workflows.",
      avatar: "./src/assets/images/avatar_kabir_1798391465222.jpg",
      tone: 4,
      skillsTeach: ["Web Development", "Java", "HTML", "CSS"],
      skillsLearn: ["Video Editing", "Figma", "Photography"],
      availability: ["Weekend Mornings", "Weekend Afternoons"],
      learningMode: "Hybrid",
      credits: 90,
      totalCreditsEarned: 110,
      completedExchanges: 6,
      sessionsTaught: 5,
      sessionsLearned: 1,
      rating: 4.9,
      reviews: [
        {
          id: "rev-kabir-1",
          fromId: "stu-neha",
          fromName: "Neha Verma",
          rating: 4.9,
          comment: "Very practical debugging advice and clear project structure guidance.",
          date: "2026-12-15"
        }
      ]
    },
    {
      id: "stu-priya",
      name: "Priya Nair",
      course: "BBA Business Analytics",
      year: "3rd Year",
      bio: "Spreadsheet enthusiast who builds automated KPI sheets and marketing reports. Wanting to learn Python and basic C++.",
      avatar: null,
      tone: 5,
      skillsTeach: ["Excel", "Digital Marketing", "Public Speaking"],
      skillsLearn: ["Python", "C++", "Data Structures and Algorithms"],
      availability: ["Weekday Afternoons", "Weekend Mornings"],
      learningMode: "Online",
      credits: 65,
      totalCreditsEarned: 75,
      completedExchanges: 3,
      sessionsTaught: 2,
      sessionsLearned: 1,
      rating: 4.6,
      reviews: [
        {
          id: "rev-priya-1",
          fromId: "stu-siddharth",
          fromName: "Siddharth Rao",
          rating: 4.6,
          comment: "Pivot tables finally clicked after twenty minutes with Priya.",
          date: "2026-12-08"
        }
      ]
    },
    {
      id: "stu-neha",
      name: "Neha Verma",
      course: "B.Des Visual Communication",
      year: "2nd Year",
      bio: "Typography nerd and poster designer exploring motion graphics and front-end CSS layouts for interactive stories.",
      avatar: null,
      tone: 2,
      skillsTeach: ["Graphic Design", "Figma", "Photography"],
      skillsLearn: ["CSS", "HTML", "Web Development"],
      availability: ["Weekday Evenings", "Weekend Mornings"],
      learningMode: "In-Person (Campus)",
      credits: 60,
      totalCreditsEarned: 70,
      completedExchanges: 3,
      sessionsTaught: 2,
      sessionsLearned: 1,
      rating: 4.8,
      reviews: [
        {
          id: "rev-neha-1",
          fromId: "stu-isha",
          fromName: "Isha Kapoor",
          rating: 4.8,
          comment: "Helped me fix my club event posters with stronger contrast and spacing.",
          date: "2026-12-05"
        }
      ]
    },
    {
      id: "stu-siddharth",
      name: "Siddharth Rao",
      course: "B.Tech Electronics & CS",
      year: "3rd Year",
      bio: "Competitive programmer who loves breaking down graphs and dynamic programming. Looking to get better at speaking clearly in demos.",
      avatar: null,
      tone: 0,
      skillsTeach: ["C++", "Data Structures and Algorithms", "Java"],
      skillsLearn: ["Public Speaking", "UI/UX Design", "Content Writing"],
      availability: ["Weekday Evenings", "Weekend Afternoons"],
      learningMode: "Hybrid",
      credits: 85,
      totalCreditsEarned: 95,
      completedExchanges: 5,
      sessionsTaught: 4,
      sessionsLearned: 1,
      rating: 4.8,
      reviews: [
        {
          id: "rev-sid-1",
          fromId: "stu-dev",
          fromName: "Dev Patel",
          rating: 4.8,
          comment: "Makes tricky tree traversal problems feel intuitive.",
          date: "2026-12-11"
        }
      ]
    },
    {
      id: "stu-isha",
      name: "Isha Kapoor",
      course: "B.A. English & Digital Media",
      year: "3rd Year",
      bio: "Editor for the campus magazine focused on clear technical writing, newsletters, and social media campaigns.",
      avatar: null,
      tone: 4,
      skillsTeach: ["Content Writing", "Public Speaking", "Digital Marketing"],
      skillsLearn: ["Figma", "Video Editing", "Graphic Design"],
      availability: ["Weekday Afternoons", "Weekend Afternoons"],
      learningMode: "Online",
      credits: 58,
      totalCreditsEarned: 68,
      completedExchanges: 2,
      sessionsTaught: 2,
      sessionsLearned: 0,
      rating: 4.7,
      reviews: []
    },
    {
      id: "stu-dev",
      name: "Dev Patel",
      course: "B.Tech Data Science",
      year: "2nd Year",
      bio: "Exploring applied machine learning models and Excel automation. Happy to swap Python tutoring for strong visual design feedback.",
      avatar: null,
      tone: 1,
      skillsTeach: ["Python", "Machine Learning", "Excel"],
      skillsLearn: ["Graphic Design", "Figma", "CSS"],
      availability: ["Weekend Mornings", "Weekday Afternoons"],
      learningMode: "Online",
      credits: 62,
      totalCreditsEarned: 72,
      completedExchanges: 3,
      sessionsTaught: 2,
      sessionsLearned: 1,
      rating: 4.5,
      reviews: []
    },
    {
      id: "stu-tanvi",
      name: "Tanvi Kulkarni",
      course: "B.Sc. Computer Science",
      year: "1st Year",
      bio: "Photography club member learning core Java and DSA. Always happy to shoot portraits or teach mobile Lightroom editing.",
      avatar: null,
      tone: 3,
      skillsTeach: ["Photography", "Video Editing"],
      skillsLearn: ["DSA Basics", "C++", "Java"],
      availability: ["Weekday Evenings", "Weekend Mornings"],
      learningMode: "In-Person (Campus)",
      credits: 54,
      totalCreditsEarned: 60,
      completedExchanges: 2,
      sessionsTaught: 1,
      sessionsLearned: 1,
      rating: 4.7,
      reviews: []
    },
    {
      id: "stu-vikram",
      name: "Vikram Singh",
      course: "MBA Tech Management",
      year: "1st Year",
      bio: "Former debate captain teaching persuasive presentations and Excel forecasting. Hoping to understand web development basics.",
      avatar: null,
      tone: 5,
      skillsTeach: ["Public Speaking", "Excel", "Digital Marketing"],
      skillsLearn: ["Web Development", "HTML", "Machine Learning"],
      availability: ["Weekend Afternoons", "Weekday Evenings"],
      learningMode: "Hybrid",
      credits: 72,
      totalCreditsEarned: 80,
      completedExchanges: 4,
      sessionsTaught: 3,
      sessionsLearned: 1,
      rating: 4.9,
      reviews: [
        {
          id: "rev-vikram-1",
          fromId: "stu-ananya",
          fromName: "Ananya Deshmukh",
          rating: 4.9,
          comment: "Gave concrete tips on pacing my capstone pitch and tightening slides.",
          date: "2026-12-09"
        }
      ]
    }
  ];

  const requests = [
    {
      id: "req-1",
      senderId: "stu-meera",
      receiverId: "stu-atharva",
      offeredSkill: "Video Editing",
      requestedSkill: "HTML",
      message: "Would love help structuring my documentary portfolio page in clean semantic HTML.",
      dateCreated: "2026-12-26",
      status: "Pending"
    },
    {
      id: "req-2",
      senderId: "stu-atharva",
      receiverId: "stu-ananya",
      offeredSkill: "C++",
      requestedSkill: "UI/UX Design",
      message: "Can walk through STL vectors and maps if we spend half the session on wireframing flows.",
      dateCreated: "2026-12-24",
      status: "Accepted"
    },
    {
      id: "req-3",
      senderId: "stu-neha",
      receiverId: "stu-atharva",
      offeredSkill: "Figma",
      requestedSkill: "CSS",
      message: "Hoping to understand CSS Grid better for my studio archive site.",
      dateCreated: "2026-12-22",
      status: "Accepted"
    },
    {
      id: "req-4",
      senderId: "stu-atharva",
      receiverId: "stu-tanvi",
      offeredSkill: "DSA Basics",
      requestedSkill: "Video Editing",
      message: "Interested in learning quick jump cuts and caption styling for demo videos.",
      dateCreated: "2026-12-20",
      status: "Pending"
    }
  ];

  const sessions = [
    {
      id: "ses-1",
      requestId: "req-2",
      partnerId: "stu-ananya",
      teacherId: "stu-ananya",
      learnerId: "stu-atharva",
      skillTaught: "UI/UX Design",
      skillLearned: "C++",
      date: "2026-12-30",
      time: "18:00",
      mode: "Hybrid",
      notes: "Library Studio Room B — bring wireframe sketches and STL practice problems.",
      status: "Upcoming",
      reviewed: false
    },
    {
      id: "ses-2",
      requestId: "req-completed-init",
      partnerId: "stu-ananya",
      teacherId: "stu-atharva",
      learnerId: "stu-ananya",
      skillTaught: "C++",
      skillLearned: "Figma",
      date: "2026-12-18",
      time: "19:00",
      mode: "Online",
      notes: "Covered pointers, pass-by-reference, and introductory Figma components.",
      status: "Completed",
      reviewed: true
    }
  ];

  const transactions = [
    {
      id: "txn-1",
      userId: "stu-atharva",
      type: "bonus",
      amount: 50,
      description: "Welcome starting credit balance",
      date: "2026-12-01"
    },
    {
      id: "txn-2",
      userId: "stu-atharva",
      type: "earned",
      amount: 10,
      description: "Completed teaching session: C++ with Ananya Deshmukh",
      date: "2026-12-18"
    },
    {
      id: "txn-3",
      userId: "stu-atharva",
      type: "spent",
      amount: -5,
      description: "Sent learning request: Video Editing with Tanvi Kulkarni",
      date: "2026-12-20"
    }
  ];

  const notifications = [
    {
      id: "not-1",
      message: "Meera Joshi sent you an exchange request: Video Editing for HTML.",
      timestamp: "2026-12-26 16:40",
      read: false,
      route: "requests"
    },
    {
      id: "not-2",
      message: "Ananya Deshmukh accepted your exchange request for UI/UX Design.",
      timestamp: "2026-12-24 19:15",
      read: false,
      route: "sessions"
    },
    {
      id: "not-3",
      message: "You earned +10 credits for completing your C++ teaching session.",
      timestamp: "2026-12-18 20:10",
      read: true,
      route: "credits"
    },
    {
      id: "not-4",
      message: "New high-compatibility match discovered: Tanvi Kulkarni (90%+ overlap).",
      timestamp: "2026-12-17 11:05",
      read: true,
      route: "matches"
    }
  ];

  return {
    version: 1,
    currentUserId: "stu-atharva",
    students,
    requests,
    sessions,
    transactions,
    notifications
  };
}
