// GirlsConnect starter community content (prototype). Members and posts are sample content written by Team TSH.
// Photos and videos are the team's own. Opportunities are NOT here: they are found live on the web (see js/api.js).
window.GC_DATA = {
  members: [
    { id: "m_jas", name: "Jas", avatar: "assets/avatars/panda1.png", likes: ["skate", "arts"] },
    { id: "m_bri", name: "Bri", avatar: "assets/avatars/panda2.png", likes: ["sports", "football"] },
    { id: "m_amara", name: "Amara", avatar: "assets/avatars/panda3.png", likes: ["volunteer", "sports"] },
    { id: "m_riya", name: "Riya", avatar: "assets/avatars/panda4.png", likes: ["volunteer", "stem"] },
    { id: "m_nova", name: "Nova", avatar: "assets/avatars/panda5.png", likes: ["gaming", "stem"] },
    { id: "m_elle", name: "Elle", avatar: "assets/avatars/panda2.png", likes: ["skate", "gaming"] },
    { id: "m_kiki", name: "Kiki", avatar: "assets/avatars/panda3.png", likes: ["gaming", "volunteer"] }
  ],

  gardens: [
    { id: "skate", name: "Skate Sisters", color: "#e0457b", desc: "Skateboarding, longboarding and roller skating. Meetups, trick tips, every level welcome." },
    { id: "gaming", name: "Pixel Club", color: "#d9822b", desc: "Girls-only lobbies for League, Valorant, Minecraft and cozy games. Find a duo who won't flame you." },
    { id: "volunteer", name: "Helping Hands", color: "#c9a227", desc: "Volunteer with other girls and log your 40 community hours together." },
    { id: "sports", name: "Game Day", color: "#3f9d5a", desc: "Flag football, soccer, basketball, volleyball and more. Pickup games and teams." },
    { id: "stem", name: "Code & Create", color: "#2f7f9e", desc: "Coding, robotics and hackathons. Ask questions, share projects, find teammates." },
    { id: "arts", name: "Art Room", color: "#b5577a", desc: "Drawing, music, dance, crafts and photography." }
  ],

  posts: [
    { id: 102, garden: "skate", tags: ["skateboarding", "feedback", "beginner"], author: "m_jas", time: "6m", feedback: true, title: "Practicing on my board. Feedback on my stance?",
      body: "Still getting comfy on the board 🛹 Is my front foot too far back? Be honest but nice pls 😅",
      media: { type: "video", src: "assets/skate.mp4" }, blooms: 64,
      comments: [{ by: "m_elle", text: "You look steady! Try your front foot just behind the front bolts." }, { by: "m_amara", text: "Bend your knees a bit more and look where you want to go, not at your feet." }, { by: "m_jas", text: "Thank you both, trying it tomorrow 💕" }] },
    { id: 103, garden: "sports", tags: ["flagfootball", "feedback", "team"], author: "m_bri", time: "22m", feedback: true, title: "Our girls' flag football game. Tips on our defence?",
      body: "We started a girls-only flag football group at the park and 20 of us came out!! Orange vs navy. Any tips on our defence lineup? Room for more girls, all levels, no tackling ever.",
      media: { type: "video", src: "assets/practice.mp4" }, blooms: 131,
      comments: [{ by: "m_nova", text: "Spread your defence wider, the middle is wide open 👀" }, { by: "m_riya", text: "Flag-pulling relay as a warm-up. Everyone ends up laughing." }] },
    { id: 104, garden: "volunteer", tags: ["volunteering", "feedback", "food"], author: "m_amara", time: "45m", feedback: true, title: "Rate our veggie turkey for the volunteer potluck",
      body: "My volunteer crew made this out of a pumpkin, carrots, grapes, cheese and marshmallows for the community lunch. Rate it out of 10 and give us ideas for next year!",
      media: { type: "image", src: "assets/turkey.jpg", alt: "A pumpkin decorated as a turkey with skewers of vegetables, fruit and marshmallows as feathers" }, blooms: 176,
      comments: [{ by: "m_nova", text: "11/10, this is art 🦃" }, { by: "m_bri", text: "Next year try bell pepper strips for rainbow feathers." }] },
    { id: 101, garden: "volunteer", tags: ["volunteering", "friends", "hours"], author: "m_riya", time: "1h", title: "Volunteering with my gals today 💛",
      body: "Spent the afternoon helping set up the community centre for the holiday drive with my best friends. So much more fun when you go together.",
      media: { type: "image", src: "assets/gals.jpg", alt: "Three girls in winter hats in a gym, faces covered for privacy" }, privacyNote: "Faces covered for privacy", blooms: 87,
      comments: [{ by: "m_kiki", text: "Which drive is it? I need hours too, can I come next time?" }, { by: "m_riya", text: "Yes! Join the 40-Hour Club squad, we go every Saturday." }] },
    { id: 2, garden: "gaming", tags: ["gaming", "league", "duo"], author: "m_nova", time: "2h", title: "Looking for a League duo, chill and no toxicity",
      body: "Silver support main looking for an ADC who wants to have fun and improve. Tired of getting flamed in normal lobbies.", blooms: 112,
      comments: [{ by: "m_kiki", text: "Jinx main here, add me 💜" }] },
    { id: 4, garden: "stem", tags: ["coding", "hackathon", "herhacks"], author: "m_riya", time: "3h", title: "At HerHacks today. Who else is here?",
      body: "First hackathon ever. Building something with the Gemini API. Ask me anything about getting started!", blooms: 203, comments: [] }
  ],


  // Real local volunteer opportunities picked by Team TSH. Always shown, no API needed.
  localOpps: [
    { title: "Teen Volunteer Opportunities", organization: "Kitchener Public Library", type: "Volunteer", where: "Kitchener", ages: "Teens", when: "See website", url: "https://www.kpl.org/teens/volunteer-opportunities", why: "Volunteer at the library and earn community hours.", counts_for_hours: true },
    { title: "Youth Advisory Council", organization: "Kitchener Public Library", type: "Volunteer", where: "Kitchener", ages: "Teens", when: "See website", url: "https://www.kpl.org/teens/youth-advisory-council", why: "Help plan teen programs and have your voice heard.", counts_for_hours: true },
    { title: "Youth Environmentalists", organization: "Kitchener Public Library", type: "Volunteer", where: "Kitchener", ages: "Teens", when: "See website", url: "https://www.kpl.org/teens/youth-environmentalists", why: "Work on green projects with other teens.", counts_for_hours: true },
    { title: "Youth Residencies", organization: "Kitchener Public Library", type: "Arts", where: "Kitchener", ages: "Teens", when: "See website", url: "https://www.kpl.org/teens/youth-residencies", why: "Share your creative skills with the community.", counts_for_hours: false },
    { title: "Volunteer with Food4Kids", organization: "Food4Kids Waterloo Region", type: "Volunteer", where: "Waterloo Region", ages: "See website", when: "See website", url: "https://food4kidswr.ca/volunteering/", why: "Pack food for local kids. Great to do with friends.", counts_for_hours: true },
    { title: "Volunteer with the City of Waterloo", organization: "City of Waterloo", type: "Volunteer", where: "Waterloo", ages: "See website", when: "See website", url: "https://www.waterloo.ca/jobs-and-volunteering/volunteer-with-the-city-of-waterloo/find-volunteering-opportunities-and-resources/", why: "City events, parks and programs.", counts_for_hours: true },
    { title: "Volunteer Opportunities", organization: "City of Kitchener", type: "Volunteer", where: "Kitchener", ages: "See website", when: "See website", url: "https://www.kitchener.ca/jobs-and-volunteering/volunteer-opportunities/", why: "Events, recreation and community programs.", counts_for_hours: true },
    { title: "Volunteer in Seniors' Long-Term Care", organization: "Region of Waterloo", type: "Volunteer", where: "Waterloo Region", ages: "See website", when: "See website", url: "https://www.regionofwaterloo.ca/programs-and-services/seniors-and-long-term-care/volunteer-student-placements-and-careers/", why: "Spend time with seniors in regional homes.", counts_for_hours: true },
    { title: "Become a Big Brother or Big Sister", organization: "Big Brothers Big Sisters of Waterloo Region", type: "Volunteer", where: "Waterloo Region", ages: "See website", when: "See website", url: "https://waterloo.bigbrothersbigsisters.ca/volunteer/", why: "Mentor a younger kid in your community.", counts_for_hours: true },
    { title: "Hospital Volunteering", organization: "Waterloo Regional Health Network", type: "Volunteer", where: "Kitchener and Waterloo", ages: "See website", when: "See website", url: "https://wrhn.ca/", why: "Help patients and families at local hospitals.", counts_for_hours: true },
    { title: "Hospital Volunteering", organization: "Cambridge Memorial Hospital", type: "Volunteer", where: "Cambridge", ages: "See website", when: "See website", url: "https://cmh.org/", why: "Help patients and visitors in Cambridge.", counts_for_hours: true }
  ],

  squads: [
    { id: "s7", name: "Flag Football Fridays", garden: "sports", members: 18, max: 24, level: "All levels", vibe: "Girls-only flag football, no tackling, snacks after.", tags: ["football", "sports"] },
    { id: "s1", name: "Saturday Skate Crew", garden: "skate", members: 8, max: 12, level: "Beginner to intermediate", vibe: "Learn tricks together, film clips, bubble tea after.", tags: ["skate", "skateboarding"] },
    { id: "s4", name: "40-Hour Club", garden: "volunteer", members: 14, max: 20, level: "Everyone", vibe: "We pick one volunteer shift a week and go together.", tags: ["volunteer", "volunteering"] },
    { id: "s2", name: "No-Flame Duo Queue", garden: "gaming", members: 4, max: 5, level: "Iron to Gold", vibe: "Ranked grind with zero toxicity. Voice chat optional.", tags: ["gaming"] },
    { id: "s5", name: "Cozy Gamers", garden: "gaming", members: 9, max: 15, level: "Chill", vibe: "Stardew, Animal Crossing, Minecraft.", tags: ["gaming", "minecraft"] },
    { id: "s6", name: "Hack Club Girls", garden: "stem", members: 6, max: 10, level: "Beginner friendly", vibe: "Build projects and go to hackathons as a team.", tags: ["coding", "stem"] }
  ],

  tutorial: [
    { target: null, text: "Hi, I'm Bloom! Everyone here is a verified student with a verified parent's OK. Let me show you around." },
    { target: "nav-feed", text: "Feed shows posts from your groups. Tap the flower to give a post a Bloom." },
    { target: "nav-gardens", text: "Groups are communities for what you love: skating, gaming, volunteering, sports, coding and art." },
    { target: "nav-opps", text: "Opportunities are real events and volunteer spots found on the web. Every link is checked before you see it." },
    { target: "nav-squads", text: "Squads are small crews matched to your interests and level." },
    { target: "nav-profile", text: "Your profile: pick an avatar, write about yourself and track your volunteer hours." },
    { target: "nav-safety", text: "Every post, photo and video is checked before anyone sees it. You can always report something." },
    { target: "open-menu", text: "Settings has accessibility options and sign out. Have fun!" }
  ]
};
