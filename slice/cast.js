// The block regulars (design section 39). Invented people from the neighbourhood, written warm and funny,
// Weed Firm style: each joke comes from who they are, never from their race. `says` keys are the moods
// rules.reply() returns, so a buyer's reaction is the heat warning. Every buyer has several of each,
// so the same joke does not come back every text.
export const CAST = [
  { id: 'dre', tier: 'basic', name: 'Lil Dre', who: 'Corner kid, fourteen in his head, nineteen on paper.',
    line: ['yo. YO. lemme get {n}. i got money this time fr',
      'u up?? need {n}. not for me. for a friend. the friend is me',
      'my cousin said u the plug. {n} pls. dont tell my cousin',
      'got my birthday money. {n}. happy birthday to me',
      'ok real talk i need {n} and i need u to not be weird about the price'],
    says: {
      fair: ['bet bet bet. you a real one.', 'yesss. telling everybody u fair. ok not everybody', 'W plug. W price. W day.', 'say less. walking over rn'],
      firm: ['damn ok inflation hit the block too huh', 'thats steep but i respect the hustle', 'ok ok. that was my snack money tho', 'u lucky i like u. coming'],
      greedy: ['bro i gotta sell my jordans for that', 'there goes my phone bill. worth it maybe', 'u do know im a child right. ok fine', 'my mom gonna ask where the money went. i will lie'],
      over: ['nah that\'s crazy. i\'m telling my mom.', 'lmaooo no', 'u tweaking. blocked. unblocked. still no', 'i aint got that kind of money i got corner money'] } },
  { id: 'kev', tier: 'basic', name: 'Kev the Barber', who: 'Cuts hair, hears everything, repeats most of it.',
    line: ['Ayo, shop\'s slow. Put me down for {n}. And tell your cousin his lineup is a crime.',
      'Between cuts. {N}. Make it quick, I got a man half-faded in the chair.',
      'Heard some things about you today. Good things. Mostly. {N}?',
      'Clippers broke, mood is low. {N} would fix the mood.',
      'Closing up early. Bring {n} and I\'ll tell you who\'s been talking about you.'],
    says: {
      fair: ['That\'s fair. I\'ll give you a free edge-up. Don\'t tell nobody.', 'Clean price, clean cut. Respect.', 'See, that\'s why I tell people you good.', 'Fair. Come by, I\'ll fix that hairline while you here.'],
      firm: ['Hm. I charge less for a fade, and a fade takes skill.', 'Little high. I\'ll be talking about it, just so you know.', 'Okay. That\'s a Saturday price on a Tuesday.', 'Fine. But you paying full price next time you in my chair.'],
      greedy: ['You lucky I like you. My chair, my rules, but your price, I guess.', 'Whole shop gonna hear about this. Lovingly.', 'That\'s robbery with a smile. I\'ll pay it.', 'I\'m raising my prices tomorrow because of you.'],
      over: ['Nah. I\'m telling the whole shop you got greedy. The WHOLE shop.', 'For that I\'d need you to cut MY hair.', 'Absolutely not. I got kids. And a landlord.', 'You lost your mind and your lineup.'] } },
  { id: 'mixtape', tier: 'basic', name: 'Lil Mixtape', who: 'Rapper. Has been "about to drop" since 2019.',
    line: ['Studio session tonight, I need {n} for the vibes. I\'ll put you in the credits.',
      'Album drops Friday. Which Friday? Don\'t worry about it. {N}.',
      'Writer\'s block, bro. {N} and the bars come back.',
      'Shooting a video in the alley. Need {n} for the extras.',
      'Got a show tonight. Open mic, but still. {N}.'],
    says: {
      fair: ['Yessir. Track nine is about you now.', 'Real recognize real. You getting a shout-out.', 'Clean deal. Gonna put that in a hook.', 'Bet. When I blow up, you first on the jet.'],
      firm: ['Pricey. That\'s cool, that\'s cool, I\'ll write about it.', 'Okay. Budget cuts on the album but okay.', 'Hm. The label gonna cover it. I am the label.', 'Fine. That\'s a sad song now, though.'],
      greedy: ['Bro I paid that with exposure money. You take exposure?', 'There goes the music video budget.', 'This why rappers go broke. People like you.', 'I\'m dissing you on the next track. Lightly.'],
      over: ['You know what, you just lost a feature.', 'Nah. I\'m an artist, not a bank.', 'That\'s more than I made on my last three songs combined.', 'No deal. You off the album.'] } },
  { id: 'bev', tier: 'mid', name: 'Auntie Bev', who: 'On the porch since before the house was built. Knows your business.',
    line: ['Baby, come here. Bring me {n}. It\'s for my knees. Don\'t look at me like that.',
      'I saw you walk by and not say hello. Bring {n} and we\'ll call it even.',
      'My stories are on and my back is acting up. {N}, sweetheart.',
      'Your mama called me. I told her you\'re doing fine. Bring {n}.',
      'Rain coming, I feel it in my hip. {N}. And sit with me a minute.'],
    says: {
      fair: ['Mm-hm. Your grandmother raised you right.', 'That\'s my baby. Come get a plate.', 'Good. You always were the smart one.', 'Fair. I\'m saving you a slice of cake.'],
      firm: ['Okay, Mr. Business. I see you.', 'Hmph. Prices going up like the rent.', 'Alright. But I remember when you was in diapers.', 'Fine. You lucky I\'m in a good mood.'],
      greedy: ['Chile. I\'ll pay it. But I\'m telling your grandmother.', 'You charging ME that? On MY porch?', 'Lord, give me strength. And give him less money.', 'I\'ll pay. And I\'ll pray for you.'],
      over: ['Get off my porch. Get OFF my porch.', 'Absolutely not. Go home and think about it.', 'I\'ve known you twenty years and you do me like this?', 'No ma\'am. I mean no sir. I mean NO.'] } },
  { id: 'ray', tier: 'mid', name: 'OG Ray', who: 'Ran this block in \'94. Still tells you about it.',
    line: ['Young blood. Back in my day we didn\'t text. Bring me {n}, and some respect.',
      'Sitting on the stoop thinking about \'94. {N} would help me think.',
      'You remind me of me. Don\'t let that go to your head. {N}.',
      'Domino game tonight. Bring {n} and I\'ll teach you how to lose with dignity.',
      'They don\'t make blocks like this anymore. {N}, youngster.'],
    says: {
      fair: ['Respect. That\'s how it was done.', 'Good. You learning.', 'Fair price, fair man. Rare these days.', 'Now that\'s old school. I like it.'],
      firm: ['In \'94 that was half that. But it ain\'t \'94.', 'Hm. You got a little hunger in you. Okay.', 'Steep. But I seen steeper.', 'Fine. Don\'t make it a habit.'],
      greedy: ['Hmph. You got heart. Greedy heart, but heart.', 'Back in my day, that got you a talking to.', 'I\'ll pay it. And I\'ll remember it.', 'You moving like the new generation. Too fast.'],
      over: ['I been doing this since before you was born. No.', 'Son. Sit down.', 'Not in this lifetime. Not in \'94 either.', 'That\'s disrespect, and I don\'t do disrespect.'] } },
  { id: 'tasha', tier: 'high', name: 'Nurse Tasha', who: 'Night shift, twelve hours, zero patience.',
    line: ['I just did a double. {N}. Back door. Do NOT make me wait.',
      'Still in scrubs. {N}. You have ten minutes.',
      'Three patients threw up on me today. {N}. Please.',
      'Off shift in 20. Need {n}. Be ready, I\'m not standing in that alley.',
      'Short version: long day, {n}, now.'],
    says: {
      fair: ['Thank you. Finally one thing today went right.', 'Perfect. You\'re my favourite person today.', 'Fair. I could cry. I won\'t. But I could.', 'Good. On my way, don\'t move.'],
      firm: ['Fine. I\'m too tired to argue.', 'Hm. Pricey. Whatever, I\'m exhausted.', 'Okay. I\'ll pick up an extra shift.', 'That\'s steep but I\'m in no state to haggle.'],
      greedy: ['I save lives for a living and you\'re robbing me. Fine. FINE.', 'That\'s a whole shift of pay. I hate this.', 'I\'m charting this as a robbery.', 'I\'ll pay it. You\'re on my list now.'],
      over: ['Absolutely not. I\'ve seen what greed does to a person. Clinically.', 'No. I\'m going home to sleep.', 'Not on a nurse\'s salary.', 'That\'s a diagnosis: delusional. No.'] } },
];
// a chat keeps one line for its whole life: pick by its id, so the same buyer rotates through theirs
export const pick = (arr, id = 0) => Array.isArray(arr) ? arr[Math.abs(id) % arr.length] : arr;
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export function greeting(id, qty, unit, chatId = 0) {
  const b = CAST.find(x => x.id === id), n = `${WORDS[qty] ?? qty} ${unit}`;
  return (pick(b?.line, chatId) ?? '').replaceAll('{n}', n).replaceAll('{N}', n[0].toUpperCase() + n.slice(1));
}
