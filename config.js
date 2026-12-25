const CARD_CONFIG = {
  // Client gate: local check so the card opens on phones without calling Apps Script.
  // The /exec URL currently 302s to Google sign-in, which blocks mobile login.
  passcode: "1053",
  dedication: "For Mom",
  fromLine: "From Vinny and the family",
  // giftReveal.url: deployed Apps Script /exec — validates passcode and emails the gift code (sendEmail).
  // Paste your /exec URL here (ignore placeholder text until deploy). See README + google-apps-script/README.md.
  giftReveal: {
    url: "https://script.google.com/macros/s/AKfycby-l4naLjyHGBrQTEGzTDfTlmt4LEFoSGOr3U1MZWHJWN9gEizOO2dtq_VGBmlccagJrw/exec",
    usePasscode: true,
  },
  gift: {
    successTitle: "3 Months of Gemini Pro",
    successMessage: "Check your email for the gift card code!",
    fallbackSuccessMessage:
      "Your gift is 3 months of Gemini Pro. If the email hasn’t arrived yet, give it a few minutes — or ask Vinny and he’ll send the code along.",
    redeemUrl: "https://play.google.com/redeem",
    helperNote:
      "Redeem to your Google Play balance to apply toward your Google AI Pro / Google One plan.",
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
      file: "IMG_6250.png",
      transition: "fade",
      captionMode: "overlay",
      stat: "Winter Kickoff",
      headline: "Snow Day Supervisor",
      caption: "Teddy kicked off the year living his absolute best life in the snow.",
    },
    {
      type: "photo",
      file: "IMG_6254.png",
      transition: "slide-left",
      captionMode: "overlay",
      stat: "Springtime",
      headline: "Cherry Blossoms & Ballparks",
      caption: "Soaking up the sun and kicking off baseball season together.",
    },
    {
      type: "photo",
      file: "IMG_6257.png",
      transition: "slide-up",
      captionMode: "separate",
      stat: "1 Published Author",
      headline: "When the Ice Breaks!",
      caption:
        "Huge milestone—celebrating Katie's book release with a matching cake!",
    },
    {
      type: "photo",
      file: "IMG_6255.png",
      transition: "slide-right",
      captionMode: "overlay",
      stat: "Under the Lights",
      headline: "Swinging for the Fences",
      caption:
        "Andy (#5) putting in the work and owning the batter's box all season.",
    },
    {
      type: "photo",
      file: "IMG_6265.PNG",
      transition: "flip-away",
      captionMode: "separate",
      stat: "~7,600+ Miles",
      headline: "Our First International Trip!",
      caption: "Taking the Sosas across the pond to Edinburgh, Scotland.",
    },
    {
      type: "photo",
      file: "IMG_6261.PNG",
      transition: "fade",
      captionMode: "overlay",
      stat: "Summer Adventures",
      headline: "All Four of Us",
      caption: "Exploring the trails and making memories together.",
    },
    {
      type: "photo",
      file: "IMG_6260.PNG",
      transition: "slide-up",
      captionMode: "overlay",
      stat: "Curtain Calls",
      headline: "Katie Owned the Stage",
      caption:
        "From college productions to unforgettable performances all year long.",
    },
    {
      type: "photo",
      file: "IMG_6268.PNG",
      transition: "slide-left",
      captionMode: "overlay",
      stat: "Front Row Fans",
      headline: "Always Showing Up",
      caption: "Backstage smiles after another awesome show.",
    },
    {
      type: "photo",
      file: "IMG_6269.PNG",
      transition: "slide-down",
      captionMode: "overlay",
      stat: "1 New Workforce Member",
      headline: "Growing Up Fast",
      caption:
        "Andy joined the workforce this year—and still cleaned up nice for Fall Homecoming!",
    },
    {
      type: "photo",
      file: "IMG_6270.PNG",
      transition: "slide-right",
      captionMode: "overlay",
      stat: "Hands Up!",
      headline: "Crossing the Finish Line",
      caption: "Keeping the energy high all the way through the fall.",
    },
    {
      type: "photo",
      file: "IMG_6273.png",
      transition: "flip-away",
      captionMode: "separate",
      stat: "1 Big Goodbye",
      headline: "So Long, Betsy!",
      caption:
        "Saying a bittersweet farewell to our trusty Highlander after years of family road trips.",
    },
    {
      type: "photo",
      file: "IMG_6272.PNG",
      transition: "fade",
      captionMode: "overlay",
      stat: "Holiday Spirit",
      headline: "Tis the Season",
      caption:
        "Katie ringing in December on stage surrounded by poinsettias.",
    },
    {
      type: "photo",
      file: "IMG_6271.PNG",
      transition: "slide-up",
      captionMode: "overlay",
      stat: "Merry Christmas!",
      headline: "Sending Love From Wake Forest",
      caption: "Wishing we could've been celebrating right there with you.",
    },
    {
      type: "photo",
      file: "IMG_6252.png",
      transition: "fade",
      captionMode: "separate",
      stat: "The Best Part",
      headline: "We Missed You Most of All",
      caption:
        "Through every mile, game, and show, you were always on our minds.",
    },
    {
      type: "photo",
      file: "mom_gemini.jpg",
      transition: "fade",
      captionMode: "separate",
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
        "You mentioned wishing you had a subscription for your favorite renovation buddy—so here's 3 months of Gemini Pro, on us!",
    },
  ],
};
