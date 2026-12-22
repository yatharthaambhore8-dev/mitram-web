// English is the source. hi.ts and mr.ts are typed as `Words`, so a missing or misspelt key fails the build.
import app from './en.app'

const en = {
  nav: { skipIntro: 'Skip intro', home: 'Home', about: 'About MITRAM', robot: 'The robot', care: 'Care Connect', how: 'How it works', tech: 'Technology', demo: 'Demonstration', team: 'Our team', login: 'Caregiver login', open: 'Open Care Connect', menu: 'Menu', close: 'Close', language: 'Language', skip: 'Skip to main content', planned: 'Planned next', privacy: 'Privacy' },
  foot: { line: 'Care that stays close, even when you are far away.', safety: 'MITRAM is an assistive student project. It does not replace doctors, emergency services or professional care. In an emergency in India, call 112.', site: 'The project', family: 'For families', screen: 'Open the robot screen', api: 'API documentation', inst: 'MIT School of Computing, MIT Art, Design and Technology University' },
  c: { play: 'Play', pause: 'Pause', full: 'Full screen', seek: 'Position in the video', loading: 'Loading', illustration: 'Illustration with fictional people', notFound: 'This page does not exist', goHome: 'Go to the home page', retry: 'Try again' },

  home: {
    h1: 'Distance should never come between care and family.',
    sub: 'MITRAM brings elderly parents and their loved ones closer through intelligent assistance, meaningful communication and accessible technology.',
    explore: 'Explore MITRAM', discover: 'Discover Care Connect',
    storyTitle: 'One ordinary Tuesday', storyLead: 'Kamala ji lives in Nashik. Her daughter Priya works in Bengaluru. Nothing dramatic happens today, and that is the point.',
    story: [
      { at: '8:30 am', place: 'Nashik', title: 'Tea first, then the tablet', text: 'The robot on the side table says it is time, in Marathi. Kamala ji finishes her tea, takes the tablet and touches one large button.' },
      { at: '8:34 am', place: 'Bengaluru', title: 'Priya sees it on the bus', text: 'Her phone shows that the morning medicine is taken. She does not have to call and ask.' },
      { at: '6:10 pm', place: 'Bengaluru', title: 'Work is over. One tap to call', text: 'Priya presses Video call in Care Connect. There is no link to send and nothing for her mother to install.' },
      { at: '6:10 pm', place: 'Nashik', title: 'The robot rings', text: 'It shows who is calling, with one button to answer and one for not now. Declining is always allowed.' },
      { at: '6:24 pm', place: 'Together', title: 'They talk about the neighbour’s wedding', text: 'Not about tablets or batteries. Those were already taken care of.' },
    ],
    probTitle: 'What changes when the children move away',
    probLead: 'Many parents prefer their own home, their own kitchen and their own street. MITRAM is built to support that choice.',
    prob: [
      { t: 'Children in another city', q: 'She calls at lunch. I am asleep. I call back, and she is in a meeting.', a: 'Either side can leave word. The robot keeps the message and reads it aloud when the parent is ready.' },
      { t: 'Long, quiet evenings', q: 'The television is on only so that someone is talking.', a: 'Calling the family is one button, on a screen that is always in the same place.' },
      { t: 'Missed medicines', q: 'Did I take the white one, or was that yesterday?', a: 'Each reminder shows the name, the dose and whether it is after food. The answer is recorded.' },
      { t: 'Phones that keep changing', q: 'The update moved everything. Now I only receive calls.', a: 'The robot’s home screen has three buttons. It looks the same every day.' },
      { t: 'Getting help in time', q: 'I did not want to disturb anyone at night.', a: 'The Help button tells every linked family member at once, and shows the numbers to phone.' },
      { t: 'Language', q: 'It asks me things in English, so I press whatever is green.', a: 'The robot shows its reminders in Marathi, Hindi or English, and reads them aloud where a voice is installed.' },
      { t: 'Unsteady internet', q: 'When it rains, the Wi-Fi goes.', a: 'Reminders are stored on the robot and still ring. Calls and messages wait until the line is back.' },
    ],
    fourTitle: 'Four things, kept simple', fourLead: 'Choose one to see it on the robot.',
    four: [{ t: 'Video calls', d: 'One button to answer.' }, { t: 'Voice', d: 'A familiar voice from the robot’s speaker.' }, { t: 'Medicine reminders', d: 'Clear names, large text, a spoken reminder.' }, { t: 'Battery', d: 'A gentle nudge before it runs low.' }], fourLink: 'See how each one works',
    robotTitle: 'Made to sit beside the newspaper', robotText: 'Matte cream, a little sage green, and a round screen that reads from across the room. Turn it around, take it apart and look inside.', robotLink: 'Look inside the robot',
    endTitle: 'Try it the way a family would', endText: 'Open Care Connect in one window and the robot screen in another. Schedule a medicine, make a call, press Help. The demo family is invented, and its hardware readings are marked as simulated.', endA: 'Open Care Connect', endB: 'See the demonstration',
  },

  about: {
    title: 'A companion for parents who live on their own terms',
    abstractT: 'Abstract', abstract: 'MITRAM is an elderly-care robot connected to a caregiver application, MITRAM Care Connect. It is designed for Indian senior citizens who live independently, and for the family members who support them from another city or country. The robot gives one fixed place in the home for calls, spoken medicine reminders and asking for help. The application lets the family schedule medicines, talk, and see the robot’s status, with the parent’s consent deciding what is shared. This prototype covers the 3D product design, the full software system and a simulation mode for parts that need physical hardware.',
    contextT: 'The Indian context', context: 'Work takes children to other cities and countries, while parents often stay in the home and neighbourhood they know. Help may come from a neighbour, a relative nearby or a daily domestic worker. Families switch between languages in one conversation. Broadband can be unreliable, and the phone in the house may be an affordable Android. These conditions shaped the design.',
    problemT: 'Problem statement', problem: 'Separate apps exist for medicine reminders, calls, alerts and monitoring. Many expect the elderly person to manage a smartphone, read English and stay online. There is a need for one simple, shared system that is arranged mainly by the family, answered with one touch by the parent, and respectful of privacy.',
    objT: 'Objectives', obj: ['Let a parent answer a call, a reminder or a message with one touch.', 'Let the family schedule medicines remotely and see what was taken or missed.', 'Deliver help requests and device warnings to every linked caregiver.', 'Work in English, Hindi and Marathi, and make it simple to add other Indian languages.', 'Keep reminders working when the internet does not.', 'Make consent part of the product: the parent decides what is shared.'],
    solT: 'Proposed solution', sol: 'A tabletop robot with a round touchscreen, camera, microphone and speaker runs a very simple interface. Care Connect runs in a modern phone browser. A FastAPI service with PostgreSQL keeps both in step over a WebSocket, and calls use WebRTC.',
    methT: 'Methodology', meth: [{ t: 'Understand', d: 'List everyday situations of parents living alone and the people who help them.' }, { t: 'Design', d: 'Model the robot in SketchUp, then rebuild it in Blender with its internal components.' }, { t: 'Build', d: 'Develop the caregiver app, the robot interface, the API and the database together.' }, { t: 'Simulate', d: 'Stand in for missing hardware with clearly marked simulated events.' }, { t: 'Test', d: 'Run automated API tests, and check both interfaces in a browser at desktop and mobile sizes.' }],
    outT: 'Project outcomes', out: ['An editable 3D model of the robot with its internal components, and an optimised web version.', 'A working caregiver application with sign-in, roles and a PostgreSQL database.', 'A robot interface that runs in a browser.', 'Calls, messages and reminders between the two in real time.'],
    limT: 'Limitations', lim: ['The software has not been tested on an assembled physical robot.', 'No field study with elderly users has been carried out yet.', 'Fall detection and temperature need sensors. Until those are connected, their alerts are simulated.', 'Spoken reminders use the voices installed on the device. Marathi may be read by a Hindi voice.', 'Calls, messages and alerts need an internet connection.'],
    futT: 'Future scope', fut: ['Assemble and calibrate the hardware prototype.', 'Trials with elderly users and families, with ethical approval.', 'Speech recognition for hands-free use in regional languages.', 'Moving between rooms, with obstacle sensing.', 'Optional health devices such as a blood-pressure monitor.', 'Gujarati, Bengali, Tamil, Telugu and Kannada.'],
  },

  robot: {
    title: 'Look around. Then look inside.', lead: 'This is the team’s SketchUp design, rebuilt in Blender with the parts it would need to work. Scroll to take it apart.',
    steps: [
      { t: 'A face that tells the time', d: 'Most of the day MITRAM is a clock that says good morning. The round screen carries three large buttons and the next medicine.' },
      { t: 'It looks you in the eye', d: 'The camera sits just above the screen, so both people look at each other. When it is in use, the screen says so.' },
      { t: 'A steady, low base', d: 'The wide cone keeps the weight low, and the speaker faces the person. Two driven wheels and a rear caster are planned for movement.' },
      { t: 'Every part, in its place', d: 'Raspberry Pi, battery, motor driver, sensors, microphone and wiring, laid out as they sit inside.' },
      { t: 'And back together', d: 'Nothing technical shows. Only a warm, quiet object for the living room.' },
    ],
    exploreT: 'Explore it yourself', exploreD: 'Drag to turn the robot. Choose a part to move closer.', apart: 'Take apart', together: 'Put together', reset: 'Show the whole robot', load: 'Load the 3D model (about 0.6 MB)', noGl: 'This device cannot show the 3D model, so here is a rendered picture.', partsT: 'Components',
    note: 'Component models, positions and sizes are design assumptions based on the project synopsis. They are not final specifications.',
    parts: {
      TouchGlass: { n: 'Round touchscreen', d: 'Large text and three buttons, readable from a chair.' },
      CameraModule: { n: 'Camera module', d: 'For video calls. Looking in without a call needs the parent’s permission.' },
      Microphone: { n: 'Microphone', d: 'Used during calls. It does not record in the background.' },
      Speaker: { n: 'Speaker', d: 'Plays voices, reminders and messages towards the front.' },
      RaspberryPi4: { n: 'Raspberry Pi', d: 'The computer. It runs the screen, calls and reminders.' },
      Battery: { n: 'Rechargeable battery', d: 'Meant to keep reminders going through a power cut.' },
      PowerBoard: { n: 'Power board', d: 'Charges the battery and supplies the Raspberry Pi.' },
      MotionSensor: { n: 'Motion sensor', d: 'Planned for sensing movement in the room, if activity sharing is on.' },
      IMU: { n: 'Tilt sensor', d: 'Planned to notice if the robot itself is knocked over.' },
      MotorDriver: { n: 'Motor driver', d: 'Passes battery power to the wheel motors.' },
      DriveWheel_L: { n: 'Mobility wheels', d: 'Two driven wheels and a rear caster. Movement is future work.' },
      Wiring: { n: 'Internal wiring', d: 'Illustrative routing between the boards, not a circuit diagram.' },
    },
  },

  care: {
    title: 'For the one who keeps checking the phone', lead: 'Care Connect opens on today: what was taken, who called, and whether anything needs you. It runs in the phone browser and can be added to the home screen.',
    walkT: 'A walk through the app', walkNote: 'These are screens from the working application, showing the invented demo family.',
    walk: [
      { t: 'Today', d: 'The next medicine, recent activity and the robot’s connection, on one screen.' }, { t: 'Medicine', d: 'Add a medicine, choose times and days, and see fourteen days of history.' }, { t: 'Messages', d: 'Write, record your voice, or pick a ready phrase in your parent’s language.' }, { t: 'Alerts', d: 'See every request for help, and note what you did so the others know.' }, { t: 'Robot', d: 'Start a video or voice call, or pair a new robot with a code.' },
    ],
    famT: 'Care is usually shared', famD: 'A son in Dubai, a daughter in Bengaluru and a cousin around the corner can each have their own access. Removing someone takes effect at once.', fam: [{ r: 'Owner', d: 'Invites and removes people, and controls the data.' }, { r: 'Caregiver', d: 'Calls, schedules medicines and answers alerts.' }, { r: 'Viewer', d: 'Sees how things are going, and cannot change anything.' }],
    consT: 'The parent decides', cons: 'Camera, location and activity sharing start switched off. The app can ask, but only the parent can say yes, on the robot’s own screen. They can switch it off again at any time.',
    ctaT: 'Set it up for your own family', ctaA: 'Create an account', ctaB: 'Use the demo family',
  },

  how: {
    title: 'The family arranges. The parent touches one button.', lead: 'Each demonstration shows Priya’s phone and the robot in Kamala ji’s hall at the same moment.',
    demos: [
      { t: 'Video calling', d: 'The call appears on the robot by itself. There is no app to open on the parent’s side.', s: ['Priya presses Video call', 'The robot rings and shows her name', 'Kamala ji touches the answer button', 'They can see each other'] },
      { t: 'Your voice, in their room', d: 'Record a few words and they play from the robot’s speaker. There are no menus in between.', s: ['Priya records a short message', 'It travels to the robot', 'The robot plays her voice', 'Kamala ji answers with one touch'] },
      { t: 'Medicine reminders', d: 'Scheduled once from the phone, then shown and spoken in the parent’s language. The robot keeps a copy, so it still rings without internet.', s: ['Priya adds the medicine and time', 'The robot saves it', 'At 8:30 it reminds, in Marathi', 'Priya sees that it was taken'] },
      { t: 'Battery', d: 'The robot asks for its charger in plain words, and the family is told before it runs out.', s: ['Everything is fine', 'At 20% the robot asks for its charger', 'Priya gets a notice and tells her mother', 'It is charging again'] },
    ],
    phone: { call: 'Video call', voice: 'Voice call', record: 'Record', recording: 'Recording', sent: 'Sent', heard: 'Heard', add: 'Add a medicine', name: 'Name', dose: 'Dose', time: 'Time', save: 'Save', saved: 'Saved on the robot', taken: 'Taken', battery: 'Robot battery', low: 'Battery is low', charging: 'Charging', online: 'Robot is online', ringing: 'Ringing', today: 'Today', mother: 'Kamala ji', end: 'End' },
  },

  tech: {
    title: 'How the pieces talk to each other', lead: 'Choose something that happens in a day, and follow it through the system.',
    nodes: [{ t: 'Family caregiver', d: 'A phone or laptop' }, { t: 'Care Connect', d: 'React web app' }, { t: 'Backend and database', d: 'FastAPI, PostgreSQL' }, { t: 'MITRAM robot', d: 'Raspberry Pi, browser screen' }, { t: 'Elderly parent', d: 'One touch, or just listening' }],
    flows: [
      { t: 'Medicine reminder', s: ['Priya adds a medicine and its time', 'The server checks and stores the schedule', 'The robot keeps its own copy', 'It rings and speaks, even offline', 'The answer returns to the app'] },
      { t: 'Voice and video call', s: ['Priya presses call', 'The server introduces the two devices', 'The robot rings', 'The parent answers', 'Sound and picture go directly between the devices where the network allows'] },
      { t: 'Sensor information', s: ['The robot reads its sensors', 'It sends a small reading, labelled as device or simulated', 'The server stores it and checks the limits', 'The app updates by itself'] },
      { t: 'Asking for help', s: ['The parent touches Help and confirms', 'The robot sends it at once', 'The server alerts every linked caregiver', 'One person acknowledges it, and the others can see who'] },
      { t: 'Battery and connection', s: ['The robot reports its battery', 'It signals twice a minute that it is online', 'If the signals stop, the server marks it offline', 'After five minutes the family is told'] },
      { t: 'Regional language', s: ['Priya picks a ready phrase in English', 'The app sends the hand-written Marathi version', 'The robot shows it and reads it aloud', 'The parent replies in Marathi'] },
    ],
    statusT: 'What works, and what does not yet', statusD: 'Checked against the code in this project.',
    st: { working: 'Working in software', sim: 'Simulated', hw: 'Needs the hardware', future: 'Future work' },
    status: [
      { k: 'working', l: ['Accounts, roles and shared access', 'Medicine schedules, reminders and history', 'Video and voice calls between two browsers', 'Messages, announcements and voice notes', 'Help button and family alerts', 'Reminders that ring without internet', 'English, Hindi and Marathi interfaces', 'Consent for camera, location and activity'] },
      { k: 'sim', l: ['Fall alerts', 'Temperature warnings', 'Unusual activity', 'Lights, fans and locks without a relay'] },
      { k: 'hw', l: ['Fall and tilt sensing on the Raspberry Pi', 'Switching relays through GPIO', 'A physical SOS button', 'Battery readings from the robot’s own pack'] },
      { k: 'future', l: ['Speech recognition and conversation', 'Moving around the house', 'Health measurements', 'Live voice translation', 'More Indian languages'] },
    ],
    hwT: 'Hardware architecture', hw: 'Raspberry Pi, camera module, round touchscreen, speaker, microphone, rechargeable battery, motion and tilt sensors, and geared motors with wheels.', swT: 'Software architecture', stack: [['Interface', 'React, TypeScript, Tailwind CSS'], ['3D and motion', 'Blender, Three.js, CSS scroll animation'], ['Server', 'Python, FastAPI, SQLAlchemy'], ['Database', 'PostgreSQL with row-level security'], ['Real time', 'WebSocket, WebRTC'], ['Robot', 'Chromium kiosk, Python sensor agent']],
    safeT: 'Built for ordinary homes', safe: [{ t: 'Slow connections', d: 'The 3D model loads only when needed, and calls use a modest bitrate. The app and the robot both reconnect by themselves.' }, { t: 'Private by default', d: 'Passwords are hashed. Each request is checked against the caregiver’s access, and the database applies the same rule again.' }, { t: 'Yours to remove', d: 'Owners choose how long records are kept, download everything, or delete the profile.' }], privacyLink: 'Read the privacy notice',
  },

  demo: {
    title: 'See it working', lead: 'From the first SketchUp model to the running system.',
    vidT: 'Original design recordings', vidD: 'The team’s own recordings of the SketchUp model, which the later 3D work follows.', vids: ['Design close-up', 'Full turn around the model'],
    liveT: 'Run the live demonstration', live: ['Open Care Connect and sign in to the demo family.', 'Go to Robot and create a pairing code.', 'Open the robot screen in another window or on another device, and enter the code.', 'Call, send a message, or add a medicine that is due in a minute.'], openApp: 'Open Care Connect', openRobot: 'Open the robot screen',
    useT: 'Three households', use: [{ t: 'A retired teacher in Nashik', d: 'Her daughter is in Bengaluru and her son in Dubai. The daughter manages the medicines. The son can look in on the day, and calls on Sundays.' }, { t: 'A couple in Nagpur', d: 'He forgets his evening tablet, and she cannot read the small print. The robot says the name and dose aloud in Hindi.' }, { t: 'A widower in a village near Satara', d: 'The internet comes and goes. Reminders keep ringing, and his answers reach the family when the line is back.' }], useNote: 'Fictional examples used for design.',
    more: 'More to look at', exploded: 'Take the robot apart', walk: 'Walk through the app', fn: 'Watch the four functions', arch: 'Follow the architecture',
  },

  team: { title: 'The people behind MITRAM', lead: 'A B.Tech final-year PBL project.', guide: 'Project guide', members: 'Team members', inst: 'Institution', year: 'Academic year', role: 'Role to be added' },

  privacy: {
    title: 'Privacy notice', lead: 'This notice describes what the software in this project does. It was written with India’s Digital Personal Data Protection framework in mind, and has not been legally reviewed.',
    s: [
      { t: 'What is stored', d: 'Caregiver name, email and phone. The parent’s profile, medicines and reminder history, alerts, messages, call times, robot readings and, with consent, activity and location.' },
      { t: 'What is not stored', d: 'Video and voice calls are not recorded. The microphone is used only during calls. Voice messages are stored until the retention period ends.' },
      { t: 'Consent', d: 'Location, activity and camera access start switched off. Only the parent can switch them on, using the robot. Either side can switch them off.' },
      { t: 'Who can see it', d: 'Only caregivers linked to that parent. The owner can remove anyone, and their access ends at once. The owner can also see a list of recent changes.' },
      { t: 'How long', d: 'Ninety days by default. The owner can choose between 7 and 365 days. Older records are deleted daily.' },
      { t: 'Your choices', d: 'The owner can download the records or erase the whole profile from Settings.' },
      { t: 'Other services', d: 'Opening the map loads picture tiles from OpenStreetMap. Calls may use a public STUN server to find a network path. No advertising or tracking is used.' },
      { t: 'Contact', d: 'To be added by the team before public use: the name and contact details of the person responsible for data requests.' },
    ],
  },

  auth: {
    login: 'Sign in to Care Connect', loginD: 'For family members and caregivers.', email: 'Email', password: 'Password', show: 'Show password', hide: 'Hide password', signin: 'Sign in', forgot: 'Forgot your password?', noAcc: 'New here?', create: 'Create an account', haveAcc: 'Already have an account?', register: 'Create your account', name: 'Your full name', phone: 'Mobile number (optional)', phoneH: '10-digit Indian number, or + and country code', passH: 'At least 10 characters', accept: 'I have read and accept the', acceptL: 'privacy notice', registerB: 'Create account',
    forgotT: 'Reset your password', forgotD: 'Enter your email and we will send a link that works for 45 minutes.', forgotOk: 'If this email has an account, a reset link is on its way.', sendLink: 'Send the link', devLink: 'No mail server is connected, so the link is shown here for development.', openLink: 'Open the reset link', resetT: 'Choose a new password', newPass: 'New password', savePass: 'Save the password', resetOk: 'Your password is changed. Please sign in.', back: 'Back to sign in', demo: 'Demo family', demoD: 'Invented people, for trying things out.', demoOwner: 'Priya, daughter. Full access', demoView: 'Rohan, son. View only',
  },

  err: { offline: 'No connection. Check the internet and try again.', server: 'Something went wrong on the server. Try again in a minute.', generic: 'That did not work. Please try again.' },
  app,
}
export type Words = typeof en
export default en
