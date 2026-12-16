/**
 * The kinds of mail a final-year student gets. `weight` says how costly it is to miss one,
 * and `examples` give the classifier a starting point before it has seen any of your mail.
 */
export const CATEGORIES = {
  'Assignment': {
    weight: 2,
    examples: [
      'take home assignment submit your github repository readme project deliverables build an application',
      'complete the task and submit your solution within 72 hours coding assignment case study',
    ],
  },
  'Exam or test': {
    weight: 2,
    examples: [
      'online assessment test link aptitude coding round exam slot proctored hall ticket syllabus',
      'semester examination timetable sessional exam scheduled quiz viva',
    ],
  },
  'Job or internship drive': {
    weight: 1,
    examples: [
      'campus placement drive eligible batch apply now job opening hiring package ctc stipend cgpa criteria',
      'internship opportunity for final year students register to apply job description role openings',
    ],
  },
  'Shortlist or interview': {
    weight: 2,
    examples: [
      'congratulations you have been shortlisted for the interview round report at the venue',
      'selected candidates technical interview hr interview schedule join the meeting shortlisted students',
    ],
  },
  'Results': {
    weight: 0,
    examples: [
      'results published marks grades revaluation re-evaluation scorecard semester results declared',
      'results of the campus drive selected list announced',
    ],
  },
  'Form, fee or registration': {
    weight: 1,
    examples: [
      'all students must fill the form pay the fee last date registration enrolment verification mandatory',
      'upload your documents submit the undertaking complete your registration before the deadline circular order',
    ],
  },
  'Event': {
    weight: 0,
    examples: [
      'you are invited to the fest workshop webinar seminar guest lecture cultural event tickets',
      'join us for the celebration competition masterclass session on campus',
      'quiz competition hackathon contest open to students win cash prizes register your team certificate of participation',
    ],
  },
  'Other': {
    weight: 0,
    examples: [
      'newsletter offer discount sale unsubscribe posted something of interest',
      'your password has been changed otp verification code do not share',
    ],
  },
};
