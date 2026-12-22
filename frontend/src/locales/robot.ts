// Words shown and spoken by the robot itself. All languages ship together, so the robot works offline in any of them.
const en = {
  morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening', night: 'Good night',
  call: 'Call', talk: 'Talk', help: 'Help', next: 'Next medicine', allDone: 'No more medicines today',
  calling: '{{name}} is calling', voiceCalling: '{{name}} wants to talk', cameraAsk: '{{name}} wants to see the room', accept: 'Answer', decline: 'Not now', end: 'End', onCall: 'Talking to {{name}}', ringing: 'Calling your family', watching: '{{name}} can see the room', connecting: 'Connecting',
  medTime: 'Medicine time', taken: 'I have taken it', later: 'In 10 minutes', after_food: 'after food', before_food: 'before food', any_time: 'with water',
  medSpeak: '{{name}}, it is time for your medicine. {{med}}, {{dose}}, {{how}}.', well: 'Well done', told: 'Your family can see this', willTell: 'Your family will see this when the internet is back',
  battery: 'Battery', charging: 'Charging', plug: 'Please plug in the charger', full: 'Charged',
  helpAsk: 'Ask your family for help?', yes: 'Yes', no: 'No', helpSent: 'Your family has been told', helpOffline: 'No internet. Please phone this number:', helpNote: 'In an emergency, dial 112',
  message: 'Message from {{name}}', listen: 'Listen', ok: 'All right', replies: ['Yes', 'No', 'Call me', 'I am fine'],
  offline: 'No internet. Medicine reminders still work.', noAnswer: 'No one answered. They can see that you called.',
  consent: { location: '{{name}} asks: may the family see where this robot is?', camera: '{{name}} asks: may the family look in through the camera without asking each time?', activity: '{{name}} asks: may the family see when you move about and talk to me?' },
  allow: 'Yes, allow', deny: 'No', changeAny: 'You can change this at any time.', privacy: 'Privacy', on: 'On', off: 'Off', back: 'Back', loc: 'Location', cam: 'Camera', act: 'Activity',
  mediaError: 'The camera or microphone is blocked on this device.',
  pair: 'Connect this robot', pairHint: 'Enter the code shown in Care Connect', connect: 'Connect', pairBad: 'This code is not correct or has expired', start: 'Touch to begin', startHint: 'This lets MITRAM speak aloud',
}
export type RobotWords = typeof en

const hi: RobotWords = {
  morning: 'सुप्रभात', afternoon: 'नमस्ते', evening: 'शुभ संध्या', night: 'शुभ रात्रि',
  call: 'कॉल', talk: 'बात', help: 'मदद', next: 'अगली दवा', allDone: 'आज की सारी दवाइयाँ हो गईं',
  calling: '{{name}} का कॉल है', voiceCalling: '{{name}} बात करना चाहते हैं', cameraAsk: '{{name}} कमरा देखना चाहते हैं', accept: 'उठाएँ', decline: 'अभी नहीं', end: 'बंद करें', onCall: '{{name}} से बात', ringing: 'परिवार को कॉल जा रहा है', watching: '{{name}} कमरा देख रहे हैं', connecting: 'जुड़ रहा है',
  medTime: 'दवा का समय', taken: 'मैंने दवा ले ली', later: '10 मिनट बाद', after_food: 'खाने के बाद', before_food: 'खाने से पहले', any_time: 'पानी के साथ',
  medSpeak: '{{name}}, दवा का समय हो गया है। {{med}}, {{dose}}, {{how}}।', well: 'बहुत बढ़िया', told: 'परिवार को दिख जाएगा', willTell: 'इंटरनेट आते ही परिवार को दिख जाएगा',
  battery: 'बैटरी', charging: 'चार्ज हो रहा है', plug: 'कृपया चार्जर लगाएँ', full: 'चार्ज हो गया',
  helpAsk: 'परिवार से मदद माँगें?', yes: 'हाँ', no: 'नहीं', helpSent: 'परिवार को बता दिया है', helpOffline: 'इंटरनेट नहीं है। इस नंबर पर फ़ोन करें:', helpNote: 'आपात स्थिति में 112 मिलाएँ',
  message: '{{name}} का संदेश', listen: 'सुनें', ok: 'ठीक है', replies: ['हाँ', 'नहीं', 'मुझे कॉल करो', 'मैं ठीक हूँ'],
  offline: 'इंटरनेट नहीं है। दवा की याद फिर भी दिलाई जाएगी।', noAnswer: 'किसी ने नहीं उठाया। उन्हें दिख जाएगा कि आपने कॉल किया था।',
  consent: { location: '{{name}} पूछ रहे हैं: क्या परिवार देख सकता है कि यह रोबोट कहाँ है?', camera: '{{name}} पूछ रहे हैं: क्या परिवार हर बार पूछे बिना कैमरे से देख सकता है?', activity: '{{name}} पूछ रहे हैं: क्या परिवार देख सकता है कि आप कब चलते-फिरते और मुझसे बात करते हैं?' },
  allow: 'हाँ, अनुमति है', deny: 'नहीं', changeAny: 'आप इसे कभी भी बदल सकते हैं।', privacy: 'निजता', on: 'चालू', off: 'बंद', back: 'वापस', loc: 'स्थान', cam: 'कैमरा', act: 'गतिविधि',
  mediaError: 'इस उपकरण पर कैमरा या माइक बंद है।',
  pair: 'इस रोबोट को जोड़ें', pairHint: 'Care Connect में दिख रहा कोड डालें', connect: 'जोड़ें', pairBad: 'यह कोड सही नहीं है या पुराना हो गया है', start: 'शुरू करने के लिए छुएँ', startHint: 'इससे मित्रम बोल पाएगा',
}

const mr: RobotWords = {
  morning: 'सुप्रभात', afternoon: 'नमस्कार', evening: 'शुभ संध्याकाळ', night: 'शुभ रात्री',
  call: 'कॉल', talk: 'बोला', help: 'मदत', next: 'पुढचं औषध', allDone: 'आजची सगळी औषधं झाली',
  calling: '{{name}} यांचा कॉल आहे', voiceCalling: '{{name}} यांना बोलायचं आहे', cameraAsk: '{{name}} यांना खोली पाहायची आहे', accept: 'घ्या', decline: 'आत्ता नको', end: 'बंद करा', onCall: '{{name}} यांच्याशी बोलणं', ringing: 'घरच्यांना कॉल जात आहे', watching: '{{name}} खोली पाहत आहेत', connecting: 'जोडत आहे',
  medTime: 'औषधाची वेळ', taken: 'मी औषध घेतलं', later: '10 मिनिटांनी', after_food: 'जेवणानंतर', before_food: 'जेवणाआधी', any_time: 'पाण्यासोबत',
  medSpeak: '{{name}}, औषधाची वेळ झाली आहे. {{med}}, {{dose}}, {{how}}.', well: 'छान', told: 'घरच्यांना हे दिसेल', willTell: 'इंटरनेट आल्यावर घरच्यांना दिसेल',
  battery: 'बॅटरी', charging: 'चार्ज होत आहे', plug: 'कृपया चार्जर लावा', full: 'चार्ज झालं',
  helpAsk: 'घरच्यांकडे मदत मागायची?', yes: 'हो', no: 'नाही', helpSent: 'घरच्यांना कळवलं आहे', helpOffline: 'इंटरनेट नाही. या नंबरवर फोन करा:', helpNote: 'आणीबाणीत 112 लावा',
  message: '{{name}} यांचा निरोप', listen: 'ऐका', ok: 'ठीक आहे', replies: ['हो', 'नाही', 'मला फोन कर', 'मी ठीक आहे'],
  offline: 'इंटरनेट नाही. औषधाची आठवण तरीही होईल.', noAnswer: 'कोणी उचललं नाही. तुम्ही कॉल केल्याचं त्यांना दिसेल.',
  consent: { location: '{{name}} विचारत आहेत: हा रोबोट कुठे आहे हे घरच्यांना दिसू द्यायचं का?', camera: '{{name}} विचारत आहेत: दर वेळी न विचारता घरच्यांनी कॅमेऱ्यातून पाहिलेलं चालेल का?', activity: '{{name}} विचारत आहेत: तुम्ही कधी हालचाल करता आणि माझ्याशी बोलता हे घरच्यांना दिसू द्यायचं का?' },
  allow: 'हो, चालेल', deny: 'नको', changeAny: 'हे तुम्ही कधीही बदलू शकता.', privacy: 'खासगीपणा', on: 'सुरू', off: 'बंद', back: 'मागे', loc: 'ठिकाण', cam: 'कॅमेरा', act: 'हालचाल',
  mediaError: 'या उपकरणावर कॅमेरा किंवा माइक बंद आहे.',
  pair: 'हा रोबोट जोडा', pairHint: 'Care Connect मध्ये दिसणारा कोड टाका', connect: 'जोडा', pairBad: 'हा कोड बरोबर नाही किंवा जुना झाला आहे', start: 'सुरू करण्यासाठी स्पर्श करा', startHint: 'यामुळे मित्रम बोलू शकेल',
}

export const robotWords = { en, hi, mr }
export const fill = (s: string, v: Record<string, string>) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => v[k] ?? '')

/** Everyday care phrases, written by hand in each language. They work without any translation service. */
export const phrasebook: { en: string; hi: string; mr: string }[] = [
  { en: 'Have you taken your medicine?', hi: 'क्या आपने दवा ले ली?', mr: 'तुम्ही औषध घेतलं का?' },
  { en: 'Have you eaten?', hi: 'क्या आपने खाना खा लिया?', mr: 'तुम्ही जेवलात का?' },
  { en: 'How are you feeling today?', hi: 'आज आपकी तबीयत कैसी है?', mr: 'आज तुमची तब्येत कशी आहे?' },
  { en: 'Please drink some water.', hi: 'थोड़ा पानी पी लीजिए।', mr: 'थोडं पाणी प्या.' },
  { en: 'I will call you this evening.', hi: 'शाम को फ़ोन पर बात करते हैं।', mr: 'मी संध्याकाळी फोन करेन.' },
  { en: 'Please rest for a while.', hi: 'थोड़ी देर आराम कर लीजिए।', mr: 'थोडा वेळ आराम करा.' },
  { en: 'Someone is coming to the door. It is all right to open.', hi: 'दरवाज़े पर कोई आ रहा है। खोल सकते हैं।', mr: 'दारावर कोणीतरी येत आहे. दार उघडलं तरी चालेल.' },
  { en: 'The doctor\'s appointment is tomorrow.', hi: 'कल डॉक्टर के पास जाना है।', mr: 'उद्या डॉक्टरांकडे जायचं आहे.' },
  { en: 'Please lock the door before sleeping.', hi: 'सोने से पहले दरवाज़ा बंद कर लीजिए।', mr: 'झोपण्याआधी दार बंद करा.' },
  { en: 'All is well here. Please do not worry.', hi: 'यहाँ सब ठीक है। चिंता मत कीजिए।', mr: 'इकडे सगळं ठीक आहे. काळजी करू नका.' },
]
