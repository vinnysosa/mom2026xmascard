const CARD_CONFIG = {
  // Client gate: set a string to validate locally before opening the card.
  // For production, prefer passcode: null and giftReveal + server validation (see README).
  passcode: null,
  dedication: "For Mom",
  fromLine: "From Vinny and the family",
  // giftReveal.url: deployed Apps Script /exec — validates passcode and emails the gift code (sendEmail).
  // Paste your /exec URL here (ignore placeholder text until deploy). See README + google-apps-script/README.md.
  giftReveal: {
    url: "https://script.google.com/macros/s/AKfycby-l4naLjyHGBrQTEGzTDfTlmt4LEFoSGOr3U1MZWHJWN9gEizOO2dtq_VGBmlccagJrw/exec",
    usePasscode: true,
  },
  gift: {
    successTitle: "6 months of Google Gemini Pro!",
    successMessage: "Check your email for the gift card code!",
    redeemUrl: "https://play.google.com/redeem",
    helperNote:
      "Redeem on Google Play to apply toward your Google AI Pro / Google One plan.",
  },
  slides: [
    {
      type: "cover",
      transition: "fade",
      headline: "525,600 Minutes",
      caption:
        "1 very big year. And we missed seeing you for all of it.",
    },
    {
      type: "photo",
      file: "scotland-1.jpg",
      transition: "slide-left",
      captionMode: "separate",
      stat: "~7,600+ Miles",
      headline: "Our First International Trip",
      caption:
        "Edinburgh Castle, the Highlands, and crossing the pond together.",
    },
    {
      type: "photo",
      file: "katie-show.jpg",
      transition: "slide-up",
      captionMode: "overlay",
      stat: "2+ Curtain Calls",
      headline: "Katie Took the Stage",
      caption: "From local shows to the Edinburgh Festival Fringe.",
    },
    {
      type: "photo",
      file: "andy-work.jpg",
      transition: "slide-right",
      captionMode: "overlay",
      stat: "1 New Workforce Member",
      headline: "Andy Joined the Workforce",
      caption: "Balancing high school, baseball, and earning a paycheck.",
    },
    {
      type: "photo",
      file: "highlander.jpg",
      transition: "flip-away",
      captionMode: "separate",
      stat: "1 Big Goodbye",
      headline: "So Long, Toyota Highlander",
      caption: "Thanks for all the family road trips and miles.",
    },
    {
      type: "photo",
      file: "highlights.jpg",
      transition: "slide-down",
      captionMode: "overlay",
      stat: "365 Days of Chaos",
      headline: "Spring & Fall Highlights",
      caption:
        "New York City, the Savannah Bananas, MAICON 2026, and Teddy holding down the fort.",
    },
    {
      type: "text",
      transition: "fade",
      stat: "1 Fearless Renovator + 1 AI Sidekick = 0 Contractors",
      headline: "Meanwhile, You Were the Real MVP",
      caption:
        "While we were running around the globe, you took on an entire home renovation solo... well, almost solo.",
    },
    {
      type: "gift",
      transition: "flip-away",
      headline: "Making It Official for 2027",
      caption:
        "You mentioned wishing you had a subscription for your favorite renovation buddy—so here's 6 months of Gemini Pro, on us.",
    },
  ],
};