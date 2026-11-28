// Demo content. Demo logins are real Supabase accounts; every other person here is fictional
// and uses an example.com address, so they cannot sign in.

const DEMO_ACCOUNTS = [
  {
    key: 'student',
    email: 'student@edusaathi.dev',
    name: 'Aarav Sharma',
    role: 'student',
    school: 'Govt. Senior Secondary School, Patna',
    class_level: 12,
    bio: 'Class 12 PCM student preparing for JEE Main. Weak spot: organic chemistry.',
  },
  {
    key: 'guider',
    email: 'guider@edusaathi.dev',
    name: 'Priya Verma',
    role: 'guider',
    bio: 'From a Navodaya school in Gaya to IIT Delhi. Happy to help with JEE strategy and hostel life.',
    profile: {
      field: 'B.Tech Computer Science',
      designation: 'Student, IIT Delhi',
      city: 'New Delhi',
      category: 'Engineering',
      tenth_marks: '96%',
      tenth_board: 'CBSE',
      twelfth_marks: '94%',
      twelfth_board: 'CBSE',
      achievements: 'JEE Advanced AIR 1842, KVPY Fellow, INMO qualifier',
      linkedin: 'https://www.linkedin.com/',
      whatsapp: '+91 90000 11111',
      mentor_type: 'tutor_mentor',
      subject: 'Mathematics, Physics',
      experience: '2 years',
    },
  },
  {
    key: 'tutor',
    email: 'tutor@edusaathi.dev',
    name: 'Rohit Kumar',
    role: 'tutor',
    bio: 'Maths tutor for Classes 9-12. Small batches, weekend doubt sessions.',
    profile: {
      field: 'M.Sc Mathematics',
      designation: 'Home tutor',
      city: 'Ranchi',
      category: 'Teaching',
      subject: 'Mathematics',
      experience: '6 years',
      tenth_marks: '88%',
      tenth_board: 'JAC',
      twelfth_marks: '91%',
      twelfth_board: 'JAC',
      achievements: 'Taught 200+ students, 40 cleared JNVST Class 9 entrance',
      whatsapp: '+91 90000 22222',
    },
  },
  {
    key: 'admin',
    email: 'admin@edusaathi.dev',
    name: 'Neha Admin',
    role: 'admin',
    bio: 'Platform administrator for the eduSaathi demo.',
  },
];

const mentor = (name, slug, profile, extra = {}) => ({ name, email: `${slug}@example.com`, profile, ...extra });

const GUIDERS = [
  mentor('Ankit Raj', 'ankit.raj', { field: 'Mechanical Engineering', designation: 'Student, NIT Patna', city: 'Patna', category: 'Engineering', tenth_marks: '92%', tenth_board: 'BSEB', twelfth_marks: '89%', twelfth_board: 'BSEB', achievements: 'JEE Main 99.2 percentile, First in family to attend college' }),
  mentor('Dr. Sana Fatima', 'sana.fatima', { field: 'MBBS', designation: 'Resident Doctor, AIIMS Patna', city: 'Patna', category: 'Medical', tenth_marks: '95%', tenth_board: 'CBSE', twelfth_marks: '93%', twelfth_board: 'CBSE', achievements: 'NEET AIR 2,310, Mentored 30 NEET aspirants' }),
  mentor('Vikash Mandal', 'vikash.mandal', { field: 'Public Administration', designation: 'Section Officer, Govt. of Jharkhand', city: 'Ranchi', category: 'Government Jobs', tenth_marks: '81%', tenth_board: 'JAC', twelfth_marks: '78%', twelfth_board: 'JAC', achievements: 'Cleared JPSC on second attempt, Writes Hindi notes for state PSC' }),
  mentor('Pooja Kumari', 'pooja.kumari', { field: 'B.Sc Nursing', designation: 'Staff Nurse, PMCH', city: 'Patna', category: 'Medical', tenth_marks: '87%', tenth_board: 'BSEB', twelfth_marks: '84%', twelfth_board: 'BSEB', achievements: 'State nursing entrance rank 112' }),
  mentor('Rahul Oraon', 'rahul.oraon', { field: 'Electrical Engineering', designation: 'Junior Engineer, Indian Railways', city: 'Dhanbad', category: 'Railways', tenth_marks: '84%', tenth_board: 'JAC', twelfth_marks: '80%', twelfth_board: 'JAC', achievements: 'RRB JE 2024 selected, Diploma topper at GP Dhanbad' }, { mentor_type: 'tutor_mentor', subject: 'Physics, Basic Electrical', experience: '3 years' }),
  mentor('Kavita Singh', 'kavita.singh', { field: 'B.Ed', designation: 'Teacher, Jawahar Navodaya Vidyalaya', city: 'Hazaribagh', category: 'Navodaya', tenth_marks: '90%', tenth_board: 'CBSE', twelfth_marks: '86%', twelfth_board: 'CBSE', achievements: 'Navodaya alumna, Prepares Class 5 students for JNVST' }),
  mentor('Amit Paswan', 'amit.paswan', { field: 'B.A. History', designation: 'Constable, Bihar Police', city: 'Gaya', category: 'Government Jobs', tenth_marks: '72%', tenth_board: 'BSEB', twelfth_marks: '75%', twelfth_board: 'BSEB', achievements: 'Cleared Bihar Police written and physical test in first attempt' }),
  mentor('Sneha Gupta', 'sneha.gupta', { field: 'B.Tech Civil Engineering', designation: 'Student, BIT Mesra', city: 'Ranchi', category: 'Engineering', tenth_marks: '94%', tenth_board: 'ICSE', twelfth_marks: '90%', twelfth_board: 'ISC', achievements: 'JEE Main 98.7 percentile, Girls in STEM volunteer' }, { mentor_type: 'tutor_mentor', subject: 'Chemistry', experience: '1 year' }),
  mentor('Manish Tiwari', 'manish.tiwari', { field: 'Defence Studies', designation: 'Lieutenant, Indian Army', city: 'Bhopal', category: 'Defence', tenth_marks: '85%', tenth_board: 'MPBSE', twelfth_marks: '82%', twelfth_board: 'MPBSE', achievements: 'NDA written and SSB cleared, Sainik School alumnus' }),
  mentor('Ritika Das', 'ritika.das', { field: 'B.A. LL.B', designation: 'Student, NLU Odisha', city: 'Cuttack', category: 'Law', tenth_marks: '93%', tenth_board: 'CBSE', twelfth_marks: '95%', twelfth_board: 'CBSE', achievements: 'CLAT AIR 640, Moot court winner' }),
  mentor('Sunil Mahto', 'sunil.mahto', { field: 'B.Com', designation: 'Netarhat Vidyalaya alumnus', city: 'Latehar', category: 'Netarhat', tenth_marks: '91%', tenth_board: 'JAC', twelfth_marks: '88%', twelfth_board: 'JAC', achievements: 'Cleared Netarhat entrance in Class 6, Guides village students every summer' }),
  mentor('Farhan Ahmed', 'farhan.ahmed', { field: 'B.Sc Agriculture', designation: 'Scholarship coordinator, NGO', city: 'Muzaffarpur', category: 'Scholarships', tenth_marks: '83%', tenth_board: 'BSEB', twelfth_marks: '86%', twelfth_board: 'BSEB', achievements: 'Helped 150 students apply on the National Scholarship Portal' }),
];

const PENDING_GUIDERS = [
  mentor('Deepak Yadav', 'deepak.yadav', { field: 'B.Tech Electronics', designation: 'Student, IIIT Ranchi', city: 'Ranchi', category: 'Engineering', achievements: 'JEE Main 97.9 percentile' }),
  mentor('Anjali Mishra', 'anjali.mishra', { field: 'B.Pharm', designation: 'Student, BIT Mesra', city: 'Ranchi', category: 'Medical', achievements: 'State pharmacy entrance rank 58' }),
];

const TUTORS = [
  mentor('Meena Devi', 'meena.devi', { field: 'M.A. Hindi', designation: 'Home tutor', city: 'Patna', category: 'Teaching', subject: 'Hindi, Sanskrit', experience: '10 years', achievements: 'Retired government school teacher' }),
  mentor('Arjun Prasad', 'arjun.prasad', { field: 'M.Sc Physics', designation: 'Coaching faculty', city: 'Kota', category: 'Teaching', subject: 'Physics', experience: '8 years', achievements: 'JEE physics faculty, Free Sunday doubt classes' }),
  mentor('Shabnam Khatoon', 'shabnam.khatoon', { field: 'B.Sc Biology', designation: 'Home tutor', city: 'Gaya', category: 'Teaching', subject: 'Biology, Science (Class 6-10)', experience: '4 years', achievements: 'NEET biology notes in Hindi' }),
  mentor('Ravi Shankar', 'ravi.shankar', { field: 'MCA', designation: 'Computer teacher', city: 'Bokaro', category: 'Teaching', subject: 'Computer Science, Coding basics', experience: '5 years', achievements: 'Runs a free weekend Python club' }),
];

const STUDENTS = [
  { name: 'Kiran Kumari', email: 'kiran.kumari@example.com', school: 'JNV Gaya', class_level: 10 },
  { name: 'Sahil Ansari', email: 'sahil.ansari@example.com', school: 'Zila School, Muzaffarpur', class_level: 11 },
  { name: 'Riya Singh', email: 'riya.singh@example.com', school: 'DAV Public School, Ranchi', class_level: 12 },
  { name: 'Mohit Oraon', email: 'mohit.oraon@example.com', school: 'Govt. High School, Lohardaga', class_level: 9 },
];

const ANNOUNCEMENTS = [
  { title: 'Welcome to eduSaathi', description: 'Find a mentor who has walked your path, download free NCERT books in Hindi or English, and message tutors near you.', daysAgo: 20 },
  { title: 'Free JEE doubt session every Sunday', description: 'Priya Verma (IIT Delhi) answers JEE Maths and Physics doubts in the chat every Sunday, 6-8 pm.', daysAgo: 6 },
  { title: 'Every NCERT book, Class 1 to 12, in Hindi and English', description: 'The Books page now lists every NCERT textbook with a direct download from ncert.nic.in, in both mediums.', link: 'https://ncert.nic.in/textbook.php', daysAgo: 3 },
  { title: 'Become a guider', description: 'Cleared an exam? Sign up as a guider and help a student from your district. Applications are reviewed within two days.', daysAgo: 1 },
];

// Conversations as [from, to, text, hoursAgo, read]. Keys refer to demo accounts or seeded people.
const CONVERSATIONS = [
  ['student', 'guider', 'Namaste didi! I am in Class 12 and scoring around 85 percentile in JEE Main mocks. How do I push past 95?', 50, true],
  ['guider', 'student', 'Hi Aarav! 85 to 95 is very doable. Which subject is pulling your score down the most?', 49, true],
  ['student', 'guider', 'Organic chemistry. I forget the reactions after a week.', 48, true],
  ['guider', 'student', 'Make a one-page reaction map per chapter and revise it every 3 days. Also do 20 PYQs per chapter, not more theory.', 47, true],
  ['guider', 'student', 'Send me your next mock analysis and we will plan the last 60 days together.', 2, false],
  ['student', 'tutor', 'Sir, do you take online classes for integration? I am in Patna.', 30, true],
  ['tutor', 'student', 'Yes, Saturday 7 pm on Google Meet. First class is free, bring your doubts.', 29, true],
  ['kiran.kumari', 'guider', 'Didi, can a Navodaya student get into IIT without coaching?', 5, false],
  ['kiran.kumari', 'guider', 'My parents cannot afford Kota.', 5, false],
];

// Book codes parsed from ncert.nic.in/textbook.php; every one was checked to download a zip.
const NCERT_BOOKS = require('./ncert.json');

function ncertResources() {
  return NCERT_BOOKS.map((b) => ({
    category: 'NCERT',
    title: b.title,
    subject: b.subject,
    class_level: b.class_level,
    medium: b.medium,
    description: `Class ${b.class_level} ${b.subject}`,
    url: `https://ncert.nic.in/textbook/pdf/${b.code}dd.zip`,
  }));
}

// Free, official or non-profit resources only.
const OTHER_RESOURCES = [
  { title: 'NTA Abhyas: free JEE and NEET mock tests', category: 'JEE', url: 'https://nta.ac.in/abhyas', description: 'Official practice tests from the National Testing Agency.' },
  { title: 'JEE Main previous papers and answer keys', category: 'JEE', url: 'https://jeemain.nta.nic.in/', description: 'Question papers, answer keys and notices from the official JEE Main site.' },
  { title: 'NEET UG official information bulletin', category: 'NEET', url: 'https://neet.nta.nic.in/', description: 'Syllabus, eligibility and exam pattern from NTA.' },
  { title: 'NCERT Exemplar problems', category: 'JEE', url: 'https://ncert.nic.in/exemplar-problems.php', description: 'Harder NCERT practice questions for Classes 6-12, useful for JEE and NEET.' },
  { title: 'DIKSHA: textbook videos and quizzes', category: 'School', url: 'https://diksha.gov.in/', description: 'Free lessons in Hindi, English and regional languages, linked to state textbooks.' },
  { title: 'SWAYAM: free online courses', category: 'College', url: 'https://swayam.gov.in/', description: 'Government courses from IITs and universities, with certificates.' },
  { title: 'Khan Academy (Hindi)', category: 'School', url: 'https://hi.khanacademy.org/', description: 'Maths and science lessons in Hindi with practice exercises.' },
  { title: 'National Scholarship Portal', category: 'Scholarship', url: 'https://scholarships.gov.in/', description: 'Apply for central and state scholarships in one place.' },
  { title: 'Navodaya Vidyalaya Samiti (JNVST)', category: 'Navodaya', url: 'https://navodaya.gov.in/', description: 'Admission notices and sample papers for the Class 6 and Class 9 entrance test.' },
  { title: 'NIOS study material', category: 'School', url: 'https://www.nios.ac.in/online-course-material.aspx', description: 'Free Class 10 and 12 books from the National Institute of Open Schooling.' },
];

module.exports = { DEMO_ACCOUNTS, GUIDERS, PENDING_GUIDERS, TUTORS, STUDENTS, ANNOUNCEMENTS, CONVERSATIONS, ncertResources, OTHER_RESOURCES };
