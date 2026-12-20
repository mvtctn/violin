/** English translations of curriculum, songs, ranks and badges (mirrors curriculum.ts / songs.ts order). */

export type StepEN = { title?: string; body?: string[]; text?: string; caption?: string } | null;
export type LessonEN = {
  title: string;
  summary: string;
  steps: StepEN[];
  exercise?: { title?: string; prompt?: string; questions?: { q: string; options: string[]; explain?: string }[] };
};

export const LEVELS_EN: Record<string, { title: string; tier: string; description: string }> = {
  l1: {
    title: "Getting to Know the Violin",
    tier: "Beginner",
    description: "Parts of the violin, posture, holding the bow and tuning.",
  },
  l2: {
    title: "Open Strings & Bowing",
    tier: "Beginner",
    description: "Make your first sounds, play down-bows and up-bows, keep a steady beat and cross strings.",
  },
  l3: {
    title: "First Position",
    tier: "Elementary",
    description: "Place fingers 1-2-3 on the A and D strings, learn the D major scale and start reading notes.",
  },
  l4: {
    title: "Your First Songs",
    tier: "Elementary",
    description: "Play complete songs with a backing band and record yourself.",
  },
  l5: {
    title: "Expanding Your Technique",
    tier: "Intermediate",
    description: "The E string, the A major scale, legato and staccato, and longer pieces.",
  },
  l6: {
    title: "Advanced & Ensemble",
    tier: "Advanced",
    description: "Low 2nd finger, the G major scale, vibrato, and playing together with piano and cello.",
  },
  l7: {
    title: "Shifting & Advanced Bowing",
    tier: "Advanced",
    description: "3rd position, spiccato, double stops and Vivaldi ensemble performance.",
  },
  l8: {
    title: "Classical Performance & Master Ensemble",
    tier: "Advanced",
    description: "Dynamics, Bach Double Concerto, Mozart Serenade and your graduation recital.",
  },
};

export const LESSONS_EN: Record<string, LessonEN> = {
  "l1-parts": {
    title: "Parts of the Violin",
    summary: "Learn the correct name of each part of the violin and the bow.",
    steps: [
      {
        title: "Your Instrument",
        body: [
          "The violin is the highest-pitched member of the violin family (violin – viola – cello – double bass). Sound is made when the bow hair rubs the string and makes it vibrate; the vibration travels through the bridge into the top of the violin, and the hollow body amplifies it.",
          "Hover over (or tap) each part in the picture to see its name and what it does.",
        ],
      },
      null,
      { text: "Don't touch the bow hair with your fingers: the oils on your skin make the hair lose its grip, and the sound will slip." },
    ],
    exercise: {
      questions: [
        { q: "Which part holds up the strings and passes their vibration into the top of the violin?", options: ["Fingerboard", "Bridge", "Scroll", "Chinrest"] },
        { q: "What do you use to make small, fine tuning adjustments?", options: ["Peg", "Frog", "Fine tuner", "Upper bout"] },
        { q: "Where do you apply rosin?", options: ["Bow hair", "Strings", "Top of the violin", "Fingerboard"] },
      ],
    },
  },
  "l1-posture": {
    title: "Standing Posture & Holding the Violin",
    summary: "Rest the violin on your shoulder, chin resting lightly, wrist straight.",
    steps: [
      {
        title: "Basic Posture",
        body: [
          "Stand up straight with your feet shoulder-width apart and your weight slightly on your left foot. Keep your shoulders relaxed.",
          "Place the violin on your left collarbone and let your jaw rest lightly on the chinrest. Point the scroll about 45° to the left and tilt it slightly upward.",
          "Your left hand supports the neck with the base of the index finger and the thumb – don't squeeze. Keep your left wrist straight; don't let it bend back into the neck.",
        ],
      },
      null,
      { text: "Self-check: take your left hand away – does the violin stay in place, held by your shoulder and chin? If so, your posture is right." },
    ],
    exercise: {
      questions: [
        { q: "Which shoulder does the violin rest on?", options: ["Right shoulder", "Left shoulder", "Center of the chest", "Either one"] },
        { q: "How should your left wrist be when holding the neck?", options: ["Bent into the neck", "Straight and relaxed", "Bent outward", "Leaning against the body of the violin"] },
        { q: "Which way should the scroll point?", options: ["Straight ahead", "About 45° to the left", "To the right", "Down toward the floor"] },
      ],
    },
  },
  "l1-bowhold": {
    title: "Holding the Bow",
    summary: "A soft, gentle hand – like holding a little bird.",
    steps: [
      {
        title: "Five Fingers, Five Jobs",
        body: [
          "Your thumb is slightly bent and sits in the corner between the frog and the bow stick. Your middle and ring fingers wrap over the stick, opposite the thumb.",
          "Your index finger rests on the stick at its second joint – this is the finger that controls weight. Your pinky is curved, with its tip standing on top of the stick for balance.",
        ],
      },
      null,
      { text: "Try the 'spider crawl': hold the bow upright and crawl your fingers up and down the stick to keep your hand flexible." },
    ],
    exercise: {
      questions: [
        { q: "Which finger balances the bow, standing curved on top of the stick?", options: ["Thumb", "Index finger", "Pinky", "Middle finger"] },
        { q: "How should your thumb be?", options: ["Stiff and straight", "Slightly bent and relaxed", "Under the bow hair", "Not touching the bow"] },
        { q: "Which finger controls how much weight goes into the string?", options: ["Index finger", "Pinky", "Ring finger", "Thumb"] },
      ],
    },
  },
  "l1-tuning": {
    title: "Tuning Your Violin",
    summary: "G – D – A – E and how to use a tuner.",
    steps: [
      {
        title: "Four Strings, a Fifth Apart",
        body: [
          "From lowest to highest: G (G3), D (D4), A (A4 = 440 Hz), E (E5). Neighboring strings are always a perfect fifth apart.",
          "Always tune the A string first, then D, G and finally E. Use the fine tuners for small adjustments; only use the pegs when a string is far out of tune.",
        ],
      },
      { title: "Listen to the 4 open strings", caption: "G – D – A – E" },
      null,
      { text: "When turning a peg, push it gently inward at the same time so it doesn't slip. Don't tune too high – the E string snaps easily!" },
    ],
    exercise: { title: "Listen and identify the open string" },
  },

  "l2-open": {
    title: "Your First Sound",
    summary: "Bow the open A and D strings.",
    steps: [
      {
        title: "The Contact Point",
        body: [
          "Place the bow between the bridge and the end of the fingerboard, keeping it parallel to the bridge. Let the natural weight of your arm sink into the string through your index finger.",
          "Bow slowly and evenly. A good sound is 'round' – no squeaking, no scratching.",
        ],
      },
      { title: "Open A string" },
      { title: "Open D string" },
    ],
    exercise: { title: "Bow the open strings: A, A, D, D" },
  },
  "l2-bowing": {
    title: "Down-Bow & Up-Bow",
    summary: "The symbols ⊓ (down-bow) and V (up-bow).",
    steps: [
      {
        title: "Two Bow Directions",
        body: [
          "Down-bow (symbol ⊓): from the frog to the tip, your arm opens out. Up-bow (symbol V): from the tip back to the frog.",
          "Strong beats usually get a down-bow. Watch the animation and count along.",
        ],
      },
      { caption: "⊓ V ⊓ V – one beat per direction" },
    ],
    exercise: { title: "Tap along with the bowing (⊓ V ⊓ V…)" },
  },
  "l2-rhythm": {
    title: "Rhythm & Beats",
    summary: "Whole, half, quarter and eighth notes, plus the metronome.",
    steps: [
      {
        title: "Note Lengths",
        body: [
          "In 4/4 time: whole note = 4 beats, half note = 2 beats, quarter note = 1 beat, eighth note = ½ beat.",
          "A metronome helps you keep a steady tempo. Tempo is measured in BPM – beats per minute.",
        ],
      },
      null,
      { title: "Quarter – quarter – half" },
    ],
    exercise: { title: "Tap right on the beat at 80 BPM" },
  },
  "l2-crossing": {
    title: "String Crossing",
    summary: "Change the height of your right arm to move to another string.",
    steps: [
      {
        title: "Each String Has Its Own 'Level'",
        body: [
          "Each string has its own right-elbow height. G string: elbow highest; E string: elbow lowest.",
          "When crossing strings, only change the height of your arm – don't suddenly twist your wrist.",
        ],
      },
      { title: "D – A – E – A" },
      null,
    ],
  },

  "l3-astring": {
    title: "Fingers 1-2-3 on the A String",
    summary: "A – B – C♯ – D.",
    steps: [
      {
        title: "First Position",
        body: [
          "Finger 1 goes about a whole step from the top of the fingerboard (B). Finger 2 (high) goes a whole step above finger 1 (C♯). Finger 3 sits right next to finger 2, a half step higher (D).",
          "Press with your fingertips, with each finger curved like a little bridge. Many beginners put tape on the fingerboard to mark the finger positions – highly recommended!",
        ],
      },
      { title: "A string: fingers 0-1-2-3" },
    ],
    exercise: { title: "Play A – B – C♯ – D" },
  },
  "l3-dstring": {
    title: "Fingers 1-2-3 on the D String",
    summary: "D – E – F♯ – G.",
    steps: [
      {
        title: "Same Finger Pattern, Different String",
        body: [
          "The finger pattern is exactly the same as on the A string: finger 1 – a whole step – finger 2 – a half step – finger 3. On the D string this gives you E, F♯ and G.",
          "Raise your right elbow slightly so the bow sits on the D string without touching the G or A string.",
        ],
      },
      { title: "D string: fingers 0-1-2-3" },
    ],
    exercise: { title: "Play D – E – F♯ – G" },
  },
  "l3-dscale": {
    title: "D Major Scale",
    summary: "8 notes on 2 strings, with piano & cello accompaniment.",
    steps: [
      {
        title: "Your First Scale",
        body: [
          "Put the D and A strings together: D E F♯ G | A B C♯ D. This is the D major scale – the foundation of a huge number of violin pieces.",
          "In ensemble mode, the piano plays broken chords and the cello holds the bass. You can slow the tempo down and mute individual instruments.",
        ],
      },
      null,
    ],
  },
  "l3-reading": {
    title: "Reading Music",
    summary: "The staff, the treble clef and where the notes sit.",
    steps: [
      {
        title: "The Treble Clef",
        body: [
          "Violin music is written in the treble clef (G clef). The five lines from bottom to top: E – G – B – D – F. The four spaces: F – A – C – E.",
          "The open G string sits below the staff on ledger lines, the open D string is just below the bottom line, the open A string is in the 2nd space, and the open E string is in the 4th space.",
        ],
      },
      { title: "Notes on the staff", caption: "The notes on the 5 lines of the staff" },
    ],
    exercise: {
      questions: [
        { q: "Which clef is violin music written in?", options: ["Bass clef (F clef)", "C clef", "Treble clef (G clef)", "D clef"] },
        { q: "Which note sits in the 2nd space (from the bottom) of the treble staff?", options: ["F", "A", "C", "E"] },
        { q: "Listen to this. Which open string is it?", options: ["G", "D", "A", "E"] },
        { q: "Which note is on the first (bottom) line of the treble staff?", options: ["E", "G", "B", "D"] },
      ],
    },
  },

  "l4-twinkle": {
    title: "Twinkle, Twinkle, Little Star",
    summary: "The classic first song for beginners, with accompaniment.",
    steps: [
      {
        title: "Your Very First Song",
        body: ["This song uses the A and E strings with fingers 1-2-3. Play each quarter note with a short bow, and each half note with a bow twice as long."],
      },
      null,
    ],
  },
  "l4-mary": {
    title: "Mary Had a Little Lamb",
    summary: "Practice fingers 1 and 2 on the A string.",
    steps: [null],
  },
  "l4-ode": {
    title: "Ode to Joy",
    summary: "Beethoven on the D string, with a dotted rhythm.",
    steps: [
      {
        title: "The Dotted Quarter Note",
        body: ["A dot after a note adds half of its value: a dotted quarter = 1½ beats, and it's usually followed by an eighth note worth ½ beat."],
      },
      null,
    ],
  },
  "l4-record": {
    title: "Record & Listen Back",
    summary: "Record your playing, listen back and assess yourself.",
    steps: [
      {
        title: "Hear Yourself",
        body: [
          "While you're playing, your attention is on your fingers, so it's hard to hear accurately. Recording helps you notice notes that are out of tune, a squeaky bow or an uneven rhythm.",
          "Tip: record the same piece once a week to clearly see your progress. Your recordings are saved in the Practice section.",
        ],
      },
    ],
    exercise: { prompt: "Record yourself playing 'Twinkle, Twinkle, Little Star' (or the D major scale)." },
  },

  "l5-estring": {
    title: "The E String",
    summary: "E – F♯ – G♯ – A.",
    steps: [
      {
        title: "The Highest String",
        body: ["The E string is thin and bright. Lower your right elbow and ease off the bow pressure a little so the sound isn't harsh."],
      },
      { title: "E string: fingers 0-1-2-3" },
    ],
    exercise: { title: "Play E – F♯ – G♯ – A" },
  },
  "l5-ascale": {
    title: "A Major Scale",
    summary: "On the A and E strings, with ensemble accompaniment.",
    steps: [null],
  },
  "l5-articulation": {
    title: "Legato & Staccato",
    summary: "Smooth, connected notes and short, detached notes.",
    steps: [
      {
        title: "Two Ways the Bow Can Speak",
        body: [
          "Legato: the notes flow smoothly into each other, with several notes in one bow direction (marked with a slur). Staccato: short, separated notes – the bow stops on the string between notes.",
        ],
      },
      { title: "Legato" },
      { title: "Staccato" },
    ],
    exercise: { title: "Tap 16 steady beats at 96 BPM" },
  },
  "l5-lightly": {
    title: "Lightly Row",
    summary: "Cross strings and keep a steady beat at a moderate tempo.",
    steps: [null],
  },

  "l6-gscale": {
    title: "Low 2nd Finger & G Major Scale",
    summary: "C natural on the A string, starting from the G string.",
    steps: [
      {
        title: "Low 2nd Finger",
        body: ["The low 2nd finger sits right next to finger 1 (a half step above it). On the A string it gives you C natural (C5); on the G string, B♭… The G major scale uses both the high 2nd finger (F♯) and the low 2nd finger (C)."],
      },
      null,
    ],
  },
  "l6-minuet": {
    title: "Minuet in G major",
    summary: "A Baroque dance in 3/4 with piano & cello.",
    steps: [null],
  },
  "l6-vibrato": {
    title: "Introduction to Vibrato",
    summary: "Make your violin 'sing' with a warmer tone.",
    steps: [
      {
        title: "Making the Note Shimmer",
        body: [
          "Vibrato is a gentle wavering of pitch around the main note (about 5–6 times per second), created by a rocking motion of the left fingertip, driven from the wrist or the arm.",
          "Practice slowly: place finger 2 on the A string, roll the fingertip back toward the scroll and then return, as evenly as a pendulum. Compare the two clips below.",
        ],
      },
      { title: "Without vibrato" },
      { title: "With vibrato" },
    ],
    exercise: { prompt: "Record one long note with vibrato on the A string (finger 2), 4 beats long." },
  },
  "l6-canon": {
    title: "Canon in D – Ensemble",
    summary: "A complete ensemble piece with piano and cello.",
    steps: [
      {
        title: "Performing with the Band",
        body: ["The cello repeats an 8-note bass line, the piano plays broken chords, and you carry the melody. Listen closely to the cello to come in on time."],
      },
      null,
    ],
  },
  "l7-pos3": {
    title: "3rd Position",
    summary: "Shift your left hand up the fingerboard to reach C6–E6.",
    steps: [
      {
        title: "Shifting Principles",
        body: [
          "In 3rd position, your 1st finger sits where your 3rd finger used to be: D5 on the A string, A5 on the E string.",
          "Let your thumb glide smoothly with your hand without squeezing the neck.",
        ],
      },
      { title: "3rd Position Range on E" },
    ],
    exercise: {
      questions: [
        { q: "In 3rd position, which note is finger 1 on the A string?", options: ["B4", "C♯5", "D5", "E5"] },
        { q: "In 3rd position, which note is finger 1 on the E string?", options: ["F♯5", "G♯5", "A5", "B5"] },
        { q: "When shifting from 1st to 3rd position, your left thumb should…", options: ["Stay locked at the nut", "Glide lightly with your hand without squeezing", "Leave the violin completely", "Grip the body tightly"] },
      ],
    },
  },
  "l7-spiccato": {
    title: "Spiccato & Martelé",
    summary: "Bouncing bow strokes and crisp classical articulation.",
    steps: [
      {
        title: "Natural Bow Bounce",
        body: [
          "Spiccato uses the natural spring of the stick near the balance point (about a third up from the frog), letting the bow bounce lightly off the string.",
          "Martelé uses a crisp 'bite' on the string before each fast stroke.",
        ],
      },
      { title: "Spiccato on Mozart's Theme" },
    ],
    exercise: { title: "Keep a steady spiccato pulse for 16 beats at 112 BPM" },
  },
  "l7-doublestops": {
    title: "Double Stops",
    summary: "Bow two adjacent strings together for rich two-part harmony.",
    steps: [
      {
        title: "Balancing Bow Weight",
        body: [
          "Set the bow hair in the middle plane between two adjacent strings (such as D and A) with relaxed arm weight so both speak evenly.",
          "Start by using an open string as a drone while fingering the melody on the next string.",
        ],
      },
      { title: "D–A Drone and Fifths" },
    ],
  },
  "l7-vivaldi": {
    title: "Spring – Vivaldi (Excerpt)",
    summary: "Radiant Baroque ensemble with harpsichord, viola and cello.",
    steps: [
      { title: "Baroque Style", body: ["Use crisp, bright strokes in the middle of the bow and lock in with the harpsichord and cello."] },
      null,
    ],
  },
  "l8-dynamics": {
    title: "Dynamics & Expression (p, f, crescendo)",
    summary: "Control bow speed, arm weight and contact point.",
    steps: [
      {
        title: "Three Tone Variables",
        body: [
          "Violin volume and colour come from three variables: bow speed, arm weight, and contact point (near the bridge = bright & projecting; near the fingerboard = soft & veiled).",
          "For a smooth crescendo, gradually increase bow speed and nudge the contact point closer to the bridge.",
        ],
      },
      { title: "Singing Legato (Méditation)" },
    ],
    exercise: {
      questions: [
        { q: "For a bright, projecting forte sound, where should you place the bow?", options: ["Over the fingerboard (sul tasto)", "Closer to the bridge", "By the scroll", "In the middle of the fingerboard"] },
        { q: "What tone does bowing over the fingerboard (sul tasto) create?", options: ["Very harsh", "Soft, gentle, with fewer high overtones", "Heavy bounce", "Silent"] },
        { q: "To play a smooth crescendo, you should…", options: ["Gradually increase bow speed and arm weight", "Slam the bow onto the string", "Stop vibrato", "Use less bow hair"] },
      ],
    },
  },
  "l8-bach": {
    title: "Bach – Double Violin Concerto (D minor)",
    summary: "Baroque contrapuntal masterpiece in D minor.",
    steps: [
      { title: "D Minor Key Signature", body: ["D minor uses B♭ (low 1st finger on A, low 2nd finger on G). Keep your eighth notes steady and crisp."] },
      null,
    ],
  },
  "l8-mozart": {
    title: "Mozart – Eine kleine Nachtmusik",
    summary: "Classical serenade with 4-part string & piano ensemble.",
    steps: [null],
  },
  "l8-tremolo-trill": {
    title: "Tremolo, Trill & Harmonics",
    summary: "Advanced solo colours: bowed tremolo, finger trill and flute-like harmonics.",
    steps: [
      {
        title: "Orchestral & Solo Colour",
        body: [
          "Tremolo: rapid wrist oscillations in the upper third of the bow for dramatic shimmer.",
          "Trill: fast, relaxed finger alternation between two adjacent notes.",
          "Harmonics: touch the string lightly at a nodal point (without pressing to the fingerboard) for a glassy, flute-like sound.",
        ],
      },
      { title: "Bowed Tremolo" },
      { title: "Finger Trill" },
      { title: "Natural Harmonics" },
    ],
    exercise: {
      questions: [
        { q: "When playing bowed tremolo, what drives the rapid motion?", options: ["The whole shoulder", "A supple right wrist in the upper third of the bow", "A locked elbow", "Only the thumb"] },
        { q: "To sound a clear natural harmonic, your left finger should…", options: ["Press hard into the fingerboard", "Touch the string lightly at a node without pressing down", "Pull the string sideways", "Use heavy vibrato"] },
        { q: "Listen: which technique is this?", options: ["Tremolo (rapid bow)", "Pizzicato (plucked)"] },
      ],
    },
  },
  "l8-recital": {
    title: "Graduation Recital",
    summary: "Record a complete performance piece with the ensemble.",
    steps: [
      {
        title: "Ready for the Stage",
        body: [
          "You have journeyed from your first open-string notes to masterpieces by Vivaldi, Bach, Mozart and Beethoven.",
          "Choose your favourite piece (such as Ave Maria, Méditation, or Czárdás) and record a full take with the ensemble to celebrate your graduation!",
        ],
      },
    ],
    exercise: { prompt: "Record your graduation recital piece with the ensemble backing." },
  },
};

export const SONGS_EN: Record<string, { title: string; composer: string; description: string }> = {
  "open-strings": {
    title: "Open String Dance",
    composer: "Violin Academy exercise",
    description: "Uses only the open D and A strings, 2 beats per note. Practice even bowing along with piano and cello.",
  },
  "scale-d": {
    title: "D Major Scale",
    composer: "Scale exercise",
    description: "Every violinist's first scale: the D string, then the A string, going up and coming back down.",
  },
  twinkle: {
    title: "Twinkle, Twinkle, Little Star",
    composer: "French folk song (Ah! vous dirai-je, maman)",
    description: "The classic melody for beginners, in A major, starting on the open A string.",
  },
  mary: {
    title: "Mary Had a Little Lamb",
    composer: "American folk song",
    description: "Three notes – C♯, B, A – on the A string: practice for fingers 1 and 2.",
  },
  ode: {
    title: "Ode to Joy",
    composer: "L. v. Beethoven – Symphony No. 9",
    description: "Beethoven's most famous melody, sitting entirely on the D string.",
  },
  "scale-a": {
    title: "A Major Scale",
    composer: "Scale exercise",
    description: "The A string, then the E string: finger 3 on the E string is G♯ – remember to place it right next to finger 2.",
  },
  "lightly-row": {
    title: "Lightly Row",
    composer: "German folk song (Hänschen klein)",
    description: "Practice crossing between the D and A strings and keeping a steady beat with half notes.",
  },
  "scale-g": {
    title: "G Major Scale",
    composer: "Scale exercise",
    description: "LOW 2nd finger on the A string (C natural) and high 2nd finger on the D string (F♯). Starts on the open G string.",
  },
  minuet: {
    title: "Minuet in G major",
    composer: "C. Petzold (Notebook for Anna Magdalena Bach)",
    description: "An elegant Baroque dance in 3/4: steady eighth notes, alternating low and high 2nd finger.",
  },
  canon: {
    title: "Canon in D",
    composer: "J. Pachelbel",
    description: "A classic ensemble piece: the cello holds an endless repeating bass line while the violin sings the melody above it.",
  },
};

export const RANKS_EN: string[] = [
  "Apprentice",
  "Student",
  "Street Busker",
  "Musician",
  "Ensemble Player",
  "Concert Artist",
  "Violin Master",
];

export const BADGES_EN: Record<string, { title: string; desc: string }> = {
  "first-lesson": { title: "First Note", desc: "Complete your first lesson" },
  tuner: { title: "Golden Ears", desc: "Tune your violin with the tuner" },
  recorder: { title: "Home Studio", desc: "Save your first recording" },
  ensemble: { title: "Band Member", desc: "Complete your first ensemble piece" },
  perfect: { title: "Perfect Score", desc: "Score 100% on a test" },
  "streak-3": { title: "Little Flame", desc: "Practice 3 days in a row" },
  "streak-7": { title: "Persistent", desc: "Practice 7 days in a row" },
  "streak-30": { title: "Iron Discipline", desc: "Practice 30 days in a row" },
  "minutes-60": { title: "Golden Hour", desc: "Practice 60 minutes in total" },
  "minutes-600": { title: "Ten Hours", desc: "Practice 600 minutes in total" },
  schedule: { title: "Planner", desc: "Create a weekly practice schedule" },
};
