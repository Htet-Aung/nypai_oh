/**
 * Official module names from the NYP course pages (checked December 2026).
 * The pages publish names only, so never present anything here as a module description.
 * Courses without an entry are graded on their booth facts and rubric alone.
 */

export interface CourseModule {
  id: string;
  name: string;
  year: number;
}

const COMMON_YEAR_1 = [
  "AI & Data Analytics",
  "Applied Mathematics in Computing",
  "Business Innovation & Enterprise",
  "Cybersecurity Technologies & Ethics",
  "Database Design & Administration",
  "Network Technologies",
  "Programming",
  "Statistical Research Methods",
  "UX Design in Web Development",
  "Web Development Project",
];

const YEAR_2_BY_COURSE: Record<string, string[]> = {
  C43: [
    "AI Innovation with Deep Learning Project",
    "AI Innovation with MLOps Project",
    "Applied Deep Learning",
    "Applied Machine Learning",
    "Data Processing on Big Data",
    "Data Structures & Algorithms",
    "Data Wrangling",
    "Full Stack Application Development",
    "Machine Learning Operations",
    "Predictive Analytics & Forecasting",
    "Responsible AI for Sustainability",
  ],
  C35: [
    "Applied Economics for Business",
    "Blockchain App Development",
    "Blockchain Innovations in FinTech",
    "Business Enterprise Application Project",
    "Digital Marketing",
    "E-Business App Development",
    "Financial Accounting & Interpretation",
    "Financial Innovation Project",
    "Low Code App Development for Business",
    "Professional Practice in Finance",
    "Responsible AI for Sustainability",
    "Sustainable Finance",
    "Technopreneurship",
  ],
  C54: [
    "Applications Security",
    "Applied AI for Cybersecurity Project",
    "Cyber Forensic Technologies & Process",
    "Cyber Threat Hunting with AI",
    "Cybersecurity Attack & Defence",
    "CyberOps & Intelligence with AI",
    "Data Security",
    "Data Structures & Algorithms",
    "Enterprise Network Security",
    "Malware Analysis",
    "Operating Systems & Security",
    "Responsible AI for Sustainability",
  ],
};

export function getCourseModules(courseCode: string): CourseModule[] {
  const yearTwo = YEAR_2_BY_COURSE[courseCode];
  if (!yearTwo) return [];
  return [
    ...yearTwo.map((name, i) => ({ id: `y2_${i + 1}`, name, year: 2 })),
    ...COMMON_YEAR_1.map((name, i) => ({ id: `y1_${i + 1}`, name, year: 1 })),
  ];
}
