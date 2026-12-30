import type { TemplateDefinition } from "@/features/templates/types";

/**
 * The Template Library catalogue (Stage 06) — curated seed data.
 *
 * Rules for every entry:
 *  - Real, usable starting content: every milestone and activity must
 *    be something a person could genuinely do. Empty cards to pad the
 *    catalogue are prohibited (Stage 06 brief).
 *  - `suggestedDuration` is a suggestion, never a deadline — the copy
 *    must never imply the user has failed if their pace differs.
 *  - Slugs are stable machine ids; they key favourites and saved
 *    selections, so a slug is never reused or renamed casually.
 *  - Add new templates by appending here (see docs/TEMPLATES.md);
 *    `addedAt` drives the "recently added" rail.
 */

export const templates: TemplateDefinition[] = [
  /* ── Money & Finance ─────────────────────────────────────────────── */
  {
    slug: "monthly-savings-plan",
    name: "Monthly Savings Plan",
    categoryId: "money_finance",
    purpose: "Build a savings habit that survives real life.",
    description:
      "A monthly savings rhythm: pick a realistic amount, make it automatic, and review the plan against what actually happened. The plan bends when a month gets expensive — the habit is what carries forward.",
    outcome:
      "A growing savings buffer and a clear, judgement-free picture of where your money goes.",
    // Who this fits and what to have ready — shown on the template preview
    // so users can decide honestly before they start.
    suitedFor: [
      "You have some income coming in and want to build a savings habit that sticks",
      "You can name one amount you could set aside every month without strain",
      "You're not sure where your money actually goes and want to see it honestly",
      "You'd rather automate saving than rely on willpower at the end of the month",
      "You want a plan that bends when a month gets expensive, not one that shames you",
    ],
    prepare: [
      "A rough figure of what you could save monthly — even a small one",
      "A few quiet minutes to pick what you're saving for",
      "A rough sense of your fixed monthly costs, like rent, transport and bills",
      "Somewhere separate to keep savings — a second account or a labelled pot",
    ],
    milestones: [
      {
        id: "set_target",
        title: "Set your savings target",
        description:
          "Decide what you are saving for and pick a monthly amount you can repeat.",
      },
      {
        id: "map_money",
        title: "Map your money",
        description:
          "Know what comes in, what leaves and what leaks each month.",
      },
      {
        id: "automate",
        title: "Make it automatic",
        description:
          "Move saving out of willpower and into a standing arrangement.",
      },
      {
        id: "first_cycle",
        title: "Complete one full month",
        description:
          "Live one whole month with the plan in motion, including the surprises.",
      },
      {
        id: "review_adjust",
        title: "Review and set the next target",
        description:
          "Compare plan against actual and choose next month's number.",
      },
    ],
    activities: [
      { id: "choose_amount", title: "Choose a monthly amount you can repeat", milestoneId: "set_target" },
      { id: "name_goal", title: "Write down what you are saving for", milestoneId: "set_target" },
      { id: "list_fixed_costs", title: "List your fixed monthly costs", milestoneId: "map_money" },
      { id: "spot_leaks", title: "Find three small leaks worth plugging", milestoneId: "map_money" },
      { id: "separate_space", title: "Set up a separate place for savings", milestoneId: "automate" },
      { id: "payday_transfer", title: "Schedule a transfer for payday", milestoneId: "automate" },
      { id: "log_deposits", title: "Log each deposit as it happens", milestoneId: "first_cycle" },
      { id: "month_end_compare", title: "At month end, compare plan vs actual", milestoneId: "review_adjust" },
      { id: "set_next_target", title: "Set next month's target — same, more or less", milestoneId: "review_adjust" },
    ],
    suggestedDuration: "A monthly rhythm — most people review after three cycles",
    suggestedDurationWeeks: null,
    addedAt: "2026-12-01",
    featured: true,
  },
  {
    slug: "personal-monthly-budget",
    name: "Personal Monthly Budget",
    categoryId: "money_finance",
    purpose: "Know exactly where your money goes each month.",
    description:
      "Turn three months of statements into a budget you can actually live with. Every category gets an honest limit, spending gets tracked gently, and the budget gets tuned until it fits your real life.",
    outcome:
      "A monthly budget you chose on purpose — and the calm of knowing where every rand, pound or dollar goes.",
    suitedFor: [
      "You can't say with confidence where your money goes each month",
      "You've tried a budget before and its limits never fitted real life",
      "You're willing to look at actual spending numbers, not remembered ones",
      "You want one simple set of categories, not a complicated system",
    ],
    prepare: [
      "Your last three months of statements, from your banking app or paperwork",
      "An evening to group your spending into categories and set limits",
      "A rough list of your fixed monthly costs as a starting point",
      "A few minutes a day to track spending during the two-week stretch",
    ],
    milestones: [
      {
        id: "gather_numbers",
        title: "Gather the numbers",
        description: "Collect what you actually spend, not what you remember.",
      },
      {
        id: "build_categories",
        title: "Build your budget",
        description: "Group spending into categories and set workable limits.",
      },
      {
        id: "live_month",
        title: "Live one month on it",
        description: "Track spending against the budget without perfectionism.",
      },
      {
        id: "tune",
        title: "Tune it into a keeper",
        description: "Adjust the categories that reality proved wrong.",
      },
    ],
    activities: [
      { id: "collect_statements", title: "Collect your last three months of statements", milestoneId: "gather_numbers" },
      { id: "group_spending", title: "Group spending into simple categories", milestoneId: "gather_numbers" },
      { id: "set_limits", title: "Set a limit for every category", milestoneId: "build_categories" },
      { id: "plan_saving", title: "Give savings a category of its own", milestoneId: "build_categories" },
      { id: "track_two_weeks", title: "Track daily spending for two weeks", milestoneId: "live_month" },
      { id: "mid_month_check", title: "Do a mid-month check-in", milestoneId: "live_month" },
      { id: "adjust_allowances", title: "Adjust the limits that didn't fit", milestoneId: "tune" },
      { id: "mark_month", title: "Note the first month you stayed on plan", milestoneId: "tune" },
    ],
    suggestedDuration: "About four weeks to the first working budget",
    suggestedDurationWeeks: 4,
    addedAt: "2026-12-01",
    featured: false,
  },

  /* ── Education & Learning ────────────────────────────────────────── */
  {
    slug: "exam-preparation",
    name: "Exam Preparation",
    categoryId: "education_learning",
    purpose: "Walk into the exam room prepared, not panicked.",
    description:
      "Map the whole syllabus, be honest about what you know, and spend your time where it counts. Active revision rounds and past-paper rehearsals replace rereading and hope.",
    outcome:
      "Exam readiness across every topic, with past papers attempted and weak spots closed.",
    suitedFor: [
      "You have an exam coming with a rough date to count back from",
      "You don't know exactly what the exam can ask about",
      "Rereading notes hasn't been working and you need a better method",
      "You can give revision a few hours most weeks between now and then",
      "You want to spend time on weak topics, not the comfortable ones",
    ],
    prepare: [
      "The syllabus or topic list your exam follows — or your best guess at one",
      "The exam date, even if it might still move",
      "A past paper or practice questions to rehearse with",
      "Your most recent marked work, if you have it, to spot weak topics",
    ],
    milestones: [
      {
        id: "map_syllabus",
        title: "Map the syllabus",
        description: "List every topic the exam can ask about.",
      },
      {
        id: "assess",
        title: "Assess what you know",
        description: "Rate your confidence per topic and find the gaps.",
      },
      {
        id: "timetable",
        title: "Build a revision timetable",
        description: "Give the weak topics the best hours of your week.",
      },
      {
        id: "active_revision",
        title: "Active revision rounds",
        description: "Summaries, self-testing and practice — not rereading.",
      },
      {
        id: "rehearsals",
        title: "Final rehearsals",
        description: "Past papers under exam conditions, then targeted fixes.",
      },
    ],
    activities: [
      { id: "list_topics", title: "List every topic and sub-topic", milestoneId: "map_syllabus" },
      { id: "rate_confidence", title: "Rate your confidence for each topic", milestoneId: "assess" },
      { id: "mark_weak", title: "Mark the three weakest topics", milestoneId: "assess" },
      { id: "split_time", title: "Split revision time by weakness, not comfort", milestoneId: "timetable" },
      { id: "write_summaries", title: "Write one-page summaries per topic", milestoneId: "active_revision" },
      { id: "self_test", title: "Self-test from memory, then check", milestoneId: "active_revision" },
      { id: "past_paper", title: "Attempt at least one past paper", milestoneId: "rehearsals" },
      { id: "mark_and_fix", title: "Mark it honestly and fix what failed", milestoneId: "rehearsals" },
      { id: "simulate_conditions", title: "Do one full paper under exam conditions", milestoneId: "rehearsals" },
      { id: "prep_logistics", title: "Prepare logistics the day before", milestoneId: "rehearsals" },
    ],
    suggestedDuration: "About six weeks of steady revision",
    suggestedDurationWeeks: 6,
    addedAt: "2026-12-01",
    featured: true,
  },
  {
    slug: "assignment-planner",
    name: "Assignment Planner",
    categoryId: "education_learning",
    purpose: "Hand in work you're proud of, without the all-nighter.",
    description:
      "Break any assignment into stages: understand the brief, plan the research, draft in pieces, and revise with time to spare. The deadline becomes a series of small, calm sessions.",
    outcome:
      "Every assignment submitted on time, in stages, with time left to review.",
    suitedFor: [
      "You have an assignment with a due date and a brief you haven't fully read",
      "You tend to leave everything until the last night",
      "You'd rather work in calm sessions than one long panic",
      "You can find a few short sessions a week until the deadline",
    ],
    prepare: [
      "The assignment brief and any marking criteria you were given",
      "The due date, so the stages can be planned backwards from it",
      "A rough sense of how many sessions a week you can spare",
      "One place to keep sources, drafts and notes together",
    ],
    milestones: [
      {
        id: "understand_brief",
        title: "Understand the brief",
        description: "Know exactly what is being asked and how it is marked.",
      },
      {
        id: "research_plan",
        title: "Research and outline",
        description: "Gather sources and turn them into a structure.",
      },
      {
        id: "draft",
        title: "First draft",
        description: "Get a complete ugly draft done, section by section.",
      },
      {
        id: "revise",
        title: "Revise and polish",
        description: "Distance, then proofread with fresh eyes.",
      },
      {
        id: "submit",
        title: "Submit",
        description: "Hand it in before the deadline, not on it.",
      },
    ],
    activities: [
      { id: "rewrite_brief", title: "Rewrite the brief in your own words", milestoneId: "understand_brief" },
      { id: "note_criteria", title: "Note the marking criteria", milestoneId: "understand_brief" },
      { id: "collect_sources", title: "Collect and skim your key sources", milestoneId: "research_plan" },
      { id: "outline_sections", title: "Outline the sections", milestoneId: "research_plan" },
      { id: "draft_intro", title: "Draft the introduction", milestoneId: "draft" },
      { id: "draft_body", title: "Draft the body, one section per session", milestoneId: "draft" },
      { id: "draft_conclusion", title: "Draft the conclusion", milestoneId: "draft" },
      { id: "reference_as_you_go", title: "Reference as you go, not at the end", milestoneId: "draft" },
      { id: "take_a_day", title: "Take a day away from the draft", milestoneId: "revise" },
      { id: "proofread_aloud", title: "Proofread out loud", milestoneId: "revise" },
      { id: "submit_early", title: "Submit at least a day early", milestoneId: "submit" },
    ],
    suggestedDuration: "Scales with your assignment's due date — plan the stages backwards from it",
    suggestedDurationWeeks: null,
    addedAt: "2026-12-01",
    featured: false,
  },
  {
    slug: "learn-a-new-skill",
    name: "Learn a New Skill",
    categoryId: "education_learning",
    purpose: "Go from curious to competent, one deliberate session at a time.",
    description:
      "Define what being able to do the skill means for you, practise on a steady rhythm, and prove it with small real projects. Progress is measured by what you can do — not by how you feel about it.",
    outcome:
      "A working ability in your chosen skill, proven by small finished projects.",
    suitedFor: [
      "You've been meaning to learn something specific — a language, a tool, a craft",
      "You can say what being able to do the skill would look like for you",
      "You can give the skill a few short sessions most weeks",
      "You'd rather finish one real project than collect half-done courses",
      "You're tired of starting things and quietly dropping them",
    ],
    prepare: [
      "The skill, written down as one 'can do' sentence you can test",
      "One course, book or person you'll learn from — just one",
      "Roughly three short slots a week you can protect for practice",
      "A tiny first project idea to aim the learning at",
    ],
    milestones: [
      {
        id: "define_can_do",
        title: "Define what 'can do' means",
        description: "Write the sentence that will be true when you've learned it.",
      },
      {
        id: "gather_materials",
        title: "Pick your materials",
        description: "One good course or book — not five half-finished ones.",
      },
      {
        id: "practice_block",
        title: "Deliberate practice block",
        description: "A fixed weekly rhythm with a written practice log.",
      },
      {
        id: "first_project",
        title: "First real project",
        description: "Use the skill for something small and genuinely useful.",
      },
      {
        id: "level_up",
        title: "Review and level up",
        description: "Find the next gap and decide whether to close it.",
      },
    ],
    activities: [
      { id: "write_statement", title: "Write your 'can do' statement", milestoneId: "define_can_do" },
      { id: "pick_one_course", title: "Pick one course, book or mentor", milestoneId: "gather_materials" },
      { id: "schedule_slots", title: "Schedule three practice slots a week", milestoneId: "practice_block" },
      { id: "keep_log", title: "Keep a practice log — what you did and what broke", milestoneId: "practice_block" },
      { id: "build_tiny", title: "Build something tiny and real", milestoneId: "first_project" },
      { id: "share_feedback", title: "Show it to someone and take the feedback", milestoneId: "first_project" },
      { id: "find_gap", title: "Name the next gap in the skill", milestoneId: "level_up" },
      { id: "decide_next", title: "Decide the next project — or declare it learned", milestoneId: "level_up" },
    ],
    suggestedDuration: "About ten weeks at a steady rhythm",
    suggestedDurationWeeks: 10,
    addedAt: "2026-12-01",
    featured: false,
  },

  /* ── Business & Career ───────────────────────────────────────────── */
  {
    slug: "start-a-business",
    name: "Start a Business",
    categoryId: "business_career",
    purpose: "Turn an idea into a real, tested offer.",
    description:
      "Talk to customers before building anything, put a simple offer in front of them, and make the first sale with the smallest possible version. Foundations follow proof — not the other way round.",
    outcome:
      "A tested offer, first customers, and the basics running — without betting everything upfront.",
    suitedFor: [
      "You have an idea you keep coming back to but haven't tested",
      "You can talk to a handful of potential customers before building anything",
      "You want proof of demand before spending serious money",
      "You're willing to sell the smallest version first, even if it's rough",
      "You'd rather learn from real customers than from more planning",
    ],
    prepare: [
      "The idea, squeezed into one sentence: who it helps and how",
      "A handful of people you could talk to who might actually buy",
      "A simple way for someone to pay you if they say yes",
      "A rough cap on what you can afford to test before earning anything",
    ],
    milestones: [
      {
        id: "sharpen_idea",
        title: "Sharpen the idea",
        description: "One sentence: who it helps and what it does for them.",
      },
      {
        id: "test_demand",
        title: "Test the demand",
        description: "Real conversations, real reactions, before building.",
      },
      {
        id: "minimum_version",
        title: "Build the minimum version",
        description: "The smallest thing that can be bought and delivered.",
      },
      {
        id: "first_sales",
        title: "Make the first sales",
        description: "Ask for the sale and deliver for real customers.",
      },
      {
        id: "foundations",
        title: "Set up the foundations",
        description: "Registration, banking and records once it's real.",
      },
    ],
    activities: [
      { id: "one_sentence_pitch", title: "Write the one-sentence pitch", milestoneId: "sharpen_idea" },
      { id: "five_conversations", title: "Talk to five potential customers", milestoneId: "test_demand" },
      { id: "price_offer", title: "Price a simple first offer", milestoneId: "test_demand" },
      { id: "landing_or_form", title: "Put up a landing page or order form", milestoneId: "minimum_version" },
      { id: "ask_for_sale", title: "Ask real people to buy", milestoneId: "first_sales" },
      { id: "deliver_first", title: "Deliver for your first customer", milestoneId: "first_sales" },
      { id: "collect_feedback", title: "Collect feedback and note what repeats", milestoneId: "first_sales" },
      { id: "register_business", title: "Register the business properly", milestoneId: "foundations" },
      { id: "open_bank", title: "Open a business bank account", milestoneId: "foundations" },
    ],
    suggestedDuration: "About twelve weeks to first sales",
    suggestedDurationWeeks: 12,
    addedAt: "2026-12-01",
    featured: true,
  },
  {
    slug: "job-search-planner",
    name: "Job Search Planner",
    categoryId: "business_career",
    purpose: "Search with a plan instead of panic-applying everywhere.",
    description:
      "Target the roles you actually want, prepare materials once, and run applications as a tracked pipeline. Interviews get practised out loud, and offers get compared against what matters to you.",
    outcome:
      "A focused search with applications sent, interviews practised and offers compared calmly.",
    suitedFor: [
      "You're job hunting and it currently feels like scattergun applying",
      "You know roughly the kind of role you want, even if not the exact one",
      "Your CV exists but hasn't been touched in a while",
      "You can give the search a few focused hours each week",
      "You want to compare offers on what matters to you, not just the number",
    ],
    prepare: [
      "Your current CV, ready to be refreshed with real results",
      "A short list of roles and companies you'd genuinely want",
      "A place to track applications so nothing gets lost",
      "A friend, or a mirror, for practising answers out loud",
    ],
    milestones: [
      {
        id: "define_target",
        title: "Define the target",
        description: "Roles, companies and what 'worth applying to' means.",
      },
      {
        id: "prepare_materials",
        title: "Prepare your materials",
        description: "CV, profile and a tailoring routine that takes minutes.",
      },
      {
        id: "application_week",
        title: "Run the applications",
        description: "A steady pipeline with everything in one place.",
      },
      {
        id: "interviews",
        title: "Interview rounds",
        description: "Practised answers, honest reflection after each one.",
      },
      {
        id: "decide",
        title: "Evaluate and decide",
        description: "Compare offers on what matters — not just the number.",
      },
    ],
    activities: [
      { id: "list_targets", title: "List target roles and companies", milestoneId: "define_target" },
      { id: "refresh_cv", title: "Refresh your CV with real results", milestoneId: "prepare_materials" },
      { id: "rewrite_profile", title: "Rewrite your online profile", milestoneId: "prepare_materials" },
      { id: "tailor_each", title: "Tailor each application — no spray-and-pray", milestoneId: "application_week" },
      { id: "track_applications", title: "Track every application in one place", milestoneId: "application_week" },
      { id: "practise_aloud", title: "Practise answers out loud", milestoneId: "interviews" },
      { id: "three_questions", title: "Prepare three questions for them", milestoneId: "interviews" },
      { id: "note_lessons", title: "After each interview, note what it taught you", milestoneId: "interviews" },
      { id: "compare_offers", title: "Compare offers on what matters to you", milestoneId: "decide" },
    ],
    suggestedDuration: "Typically six to eight weeks of active searching",
    suggestedDurationWeeks: 8,
    addedAt: "2026-12-01",
    featured: false,
  },
  {
    slug: "prepare-for-performance-review",
    name: "Prepare for a Performance Review",
    categoryId: "business_career",
    purpose: "Walk in with evidence, not nerves.",
    description:
      "Gather the facts of what you did, reflect honestly on feedback, and turn it into clear asks for what comes next. The review becomes a conversation you prepared for — not one you endured.",
    outcome:
      "A review grounded in your real work, with clear asks for what's next.",
    suitedFor: [
      "You have a review coming up and no clear idea what you'll say",
      "You did real work this period but can't recall the specifics under pressure",
      "You want to ask for something — growth, scope, a change — with evidence",
      "You'd rather walk in prepared than let nerves do the talking",
    ],
    prepare: [
      "Roughly two weeks of head start, so evidence beats memory",
      "Anything that jogs your recall — emails, messages, tickets, past feedback",
      "One or two things you genuinely want from the conversation",
      "A quiet ten minutes to rehearse your opening line",
    ],
    milestones: [
      {
        id: "collect_evidence",
        title: "Collect your evidence",
        description: "Wins, numbers and thanks — written down with specifics.",
      },
      {
        id: "reflect",
        title: "Reflect honestly",
        description: "Name growth areas yourself, before they are named for you.",
      },
      {
        id: "draft_asks",
        title: "Draft your asks",
        description: "One or two concrete things you want from the conversation.",
      },
      {
        id: "conversation",
        title: "Have the conversation",
        description: "Open with evidence, close with agreed next steps.",
      },
    ],
    activities: [
      { id: "list_wins", title: "List your wins with facts and dates", milestoneId: "collect_evidence" },
      { id: "note_metrics", title: "Note the metrics you moved", milestoneId: "collect_evidence" },
      { id: "gather_thanks", title: "Collect thanks and praise from colleagues", milestoneId: "collect_evidence" },
      { id: "name_growth", title: "Name two growth areas yourself", milestoneId: "reflect" },
      { id: "dev_goal", title: "Write your development goal", milestoneId: "reflect" },
      { id: "write_ask", title: "Draft one clear ask", milestoneId: "draft_asks" },
      { id: "rehearse_open", title: "Rehearse your opening line", milestoneId: "conversation" },
    ],
    suggestedDuration: "About two weeks of preparation",
    suggestedDurationWeeks: 2,
    addedAt: "2026-12-08",
    featured: false,
  },

  /* ── Personal Development ────────────────────────────────────────── */
  {
    slug: "discover-my-talents",
    name: "Discover My Talents",
    categoryId: "personal_development",
    purpose: "Find out what you're naturally good at — with evidence.",
    description:
      "Mine your history for moments that came easily, ask the people around you what they see, and test small hunches with real tasks. You finish with a written, evidenced list of strengths — not vibes.",
    outcome:
      "A written list of your real strengths, with examples that prove each one.",
    suitedFor: [
      "You're unsure what you're actually good at and tired of guessing",
      "You can look back at past moments without over-editing them",
      "You have a few people who know you well and will answer honestly",
      "You're willing to try a couple of unfamiliar things and watch how they feel",
      "You want evidence behind your strengths, not vibes",
    ],
    prepare: [
      "A quiet hour to list moments you're proud of",
      "Three people who'll tell you the truth when you ask what you do well",
      "Two small unfamiliar tasks you could try, even tiny ones",
      "Somewhere to write the list so it survives past this week",
    ],
    milestones: [
      {
        id: "mine_history",
        title: "Mine your history",
        description: "Find the moments that were easy for you and hard for others.",
      },
      {
        id: "ask_people",
        title: "Ask the people around you",
        description: "Collect what others consistently come to you for.",
      },
      {
        id: "test_small",
        title: "Test in small ways",
        description: "Try two unfamiliar tasks and watch what energises you.",
      },
      {
        id: "name_strengths",
        title: "Name your strengths",
        description: "Write the list and one way to use each strength.",
      },
    ],
    activities: [
      { id: "proud_moments", title: "List ten moments you're proud of", milestoneId: "mine_history" },
      { id: "mark_easy", title: "Mark which ones came easily", milestoneId: "mine_history" },
      { id: "ask_three", title: "Ask three people what you do well", milestoneId: "ask_people" },
      { id: "try_two", title: "Try two small unfamiliar tasks", milestoneId: "test_small" },
      { id: "note_energy", title: "Note what energised you and what drained you", milestoneId: "test_small" },
      { id: "write_top_five", title: "Write your top five strengths", milestoneId: "name_strengths" },
      { id: "plan_use", title: "Plan one way to use each strength this month", milestoneId: "name_strengths" },
    ],
    suggestedDuration: "About four weeks of looking and testing",
    suggestedDurationWeeks: 4,
    addedAt: "2026-12-01",
    featured: true,
  },
  {
    slug: "personal-routine-reset",
    name: "Personal Routine Reset",
    categoryId: "personal_development",
    purpose: "Rebuild your day around what matters to you.",
    description:
      "Audit one honest week, design the day you'd actually want, and trial it for two weeks. Whatever survives the trial is the routine — the rest was decoration.",
    outcome:
      "A daily routine you chose on purpose — and kept for a month.",
    suitedFor: [
      "Your days feel shapeless and you can't say where the hours went",
      "You know something needs to change but not exactly what",
      "You'd rather design one ordinary day than chase a perfect morning",
      "You can keep a simple time log for one week, honestly",
      "You're open to trialling a new routine for two weeks and letting it prove itself",
    ],
    prepare: [
      "A way to track a week of your time — paper or phone, whatever you'll keep up",
      "A rough note of when your energy is highest and lowest",
      "One habit you'd protect even on a bad day — your anchor",
      "A clear idea of which time leak you'd give up first",
    ],
    milestones: [
      {
        id: "audit_week",
        title: "Audit the current week",
        description: "Track where the hours really go, without judgement.",
      },
      {
        id: "design_day",
        title: "Design the ideal ordinary day",
        description: "Morning and evening bookends plus one anchor habit.",
      },
      {
        id: "trial",
        title: "Run the two-week trial",
        description: "Live the design daily and note what breaks.",
      },
      {
        id: "make_stick",
        title: "Make it stick",
        description: "Keep what worked, drop what didn't, set the rhythm.",
      },
    ],
    activities: [
      { id: "track_week", title: "Track one honest week of your time", milestoneId: "audit_week" },
      { id: "mark_energy", title: "Mark your energy highs and lows", milestoneId: "audit_week" },
      { id: "choose_anchor", title: "Choose one anchor habit", milestoneId: "design_day" },
      { id: "design_bookends", title: "Design morning and evening bookends", milestoneId: "design_day" },
      { id: "remove_leak", title: "Remove one clear time leak", milestoneId: "design_day" },
      { id: "run_trial", title: "Run the two-week trial", milestoneId: "trial" },
      { id: "adjust_week_one", title: "Adjust after week one", milestoneId: "trial" },
      { id: "lock_routine", title: "Lock in the routine that survived", milestoneId: "make_stick" },
    ],
    suggestedDuration: "About three weeks from audit to settled routine",
    suggestedDurationWeeks: 3,
    addedAt: "2026-12-01",
    featured: false,
  },

  /* ── Life Events & Experiences ───────────────────────────────────── */
  {
    slug: "obtain-my-driving-licence",
    name: "Obtain My Driving Licence",
    categoryId: "life_events",
    purpose: "From learner to licensed, with every box ticked.",
    description:
      "The whole path in order: learner's permit, theory, supervised hours, the practical test and the first solo drives. Each milestone is a real gate — so nothing surprises you at the test centre.",
    outcome:
      "Your licence in hand — theory passed, test passed, paperwork done.",
    suitedFor: [
      "You're starting from scratch and want the whole licence path in order",
      "You already know which licence you're going for",
      "You can fit lessons and supervised practice around your week",
      "You want each gate — permit, theory, test — planned before it sneaks up",
    ],
    prepare: [
      "A quick look at your region's licensing steps — they differ by country",
      "A rough sense of what lessons and test fees cost where you live",
      "Some weekly space for lessons and supervised practice",
      "A way to log hours as you go, even on your phone",
    ],
    milestones: [
      {
        id: "learners_permit",
        title: "Get the learner's permit",
        description: "Eligibility, paperwork and the first booking done.",
      },
      {
        id: "theory_test",
        title: "Pass the theory test",
        description: "Road rules studied and the test passed.",
      },
      {
        id: "practice_hours",
        title: "Log the practice hours",
        description: "Lessons plus supervised practice, logged honestly.",
      },
      {
        id: "practical_test",
        title: "Pass the practical test",
        description: "Mock tests first, then the real one.",
      },
      {
        id: "first_solo",
        title: "First drives on your own",
        description: "Short, planned solo drives to build real confidence.",
      },
    ],
    activities: [
      { id: "check_eligibility", title: "Check eligibility and requirements", milestoneId: "learners_permit" },
      { id: "book_learner", title: "Book the learner's test", milestoneId: "learners_permit" },
      { id: "study_rules", title: "Study the road rules", milestoneId: "theory_test" },
      { id: "pass_theory", title: "Pass the theory test", milestoneId: "theory_test" },
      { id: "book_lessons", title: "Book driving lessons", milestoneId: "practice_hours" },
      { id: "log_hours", title: "Log every supervised hour", milestoneId: "practice_hours" },
      { id: "practise_routes", title: "Practise the common test routes", milestoneId: "practice_hours" },
      { id: "mock_test", title: "Do a mock test with your instructor", milestoneId: "practical_test" },
      { id: "book_practical", title: "Book the practical test", milestoneId: "practical_test" },
      { id: "collect_licence", title: "Collect your licence", milestoneId: "practical_test" },
      { id: "plan_solo_drive", title: "Plan your first solo drive", milestoneId: "first_solo" },
    ],
    suggestedDuration: "Typically three to six months, depending on test availability",
    suggestedDurationWeeks: null,
    addedAt: "2026-12-01",
    featured: false,
  },
  {
    slug: "plan-a-move-to-a-new-home",
    name: "Plan a Move to a New Home",
    categoryId: "life_events",
    purpose: "Move house without the chaos.",
    description:
      "Decide, budget, pack in stages, move, and settle in — with the admin switched over and the old place handed back properly. Boxes get labelled, essentials stay findable, nothing lives in limbo.",
    outcome:
      "Moved in, essentials unpacked, admin switched over and your deposit recovered.",
    suitedFor: [
      "You're moving home and the to-do list currently lives in your head",
      "You have a rough moving window — a lease ending or a sale completing",
      "You want boxes labelled and essentials findable, not chaos on day one",
      "You'd rather hand the old place back properly and see your deposit again",
    ],
    prepare: [
      "A rough moving date, even a loose one",
      "A budget figure for the move — transport, deposits and the boring costs",
      "A shortlist of areas or places you're seriously considering",
      "A few sturdy boxes and a marker, because labelling starts early",
    ],
    milestones: [
      {
        id: "decide_budget",
        title: "Decide and budget",
        description: "Where you're going and what the move can cost.",
      },
      {
        id: "paperwork",
        title: "Prepare the paperwork",
        description: "Lease or sale confirmed, movers booked, dates fixed.",
      },
      {
        id: "pack_stages",
        title: "Pack in stages",
        description: "Declutter first, label everything, keep an essentials bag.",
      },
      {
        id: "moving_day",
        title: "Moving day",
        description: "Everything has a place and a person responsible.",
      },
      {
        id: "settle_in",
        title: "Settle in",
        description: "Admin switched, old place handed back, home works.",
      },
    ],
    activities: [
      { id: "set_budget", title: "Set the moving budget", milestoneId: "decide_budget" },
      { id: "shortlist_areas", title: "Shortlist areas and compare them honestly", milestoneId: "decide_budget" },
      { id: "view_compare", title: "View and compare options", milestoneId: "decide_budget" },
      { id: "confirm_lease", title: "Confirm the lease or sale", milestoneId: "paperwork" },
      { id: "book_movers", title: "Book movers or transport", milestoneId: "paperwork" },
      { id: "declutter", title: "Declutter room by room", milestoneId: "pack_stages" },
      { id: "label_boxes", title: "Label boxes by room and priority", milestoneId: "pack_stages" },
      { id: "essentials_bag", title: "Pack an essentials bag", milestoneId: "pack_stages" },
      { id: "final_walkthrough", title: "Do the final walkthrough", milestoneId: "moving_day" },
      { id: "update_address", title: "Update your address everywhere", milestoneId: "settle_in" },
      { id: "recover_deposit", title: "Recover your deposit", milestoneId: "settle_in" },
    ],
    suggestedDuration: "About six weeks from decision to settled",
    suggestedDurationWeeks: 6,
    addedAt: "2026-12-08",
    featured: false,
  },

  /* ── Wellbeing & Relationships ───────────────────────────────────── */
  {
    slug: "weekly-wellbeing-checkin",
    name: "Weekly Wellbeing Check-in",
    categoryId: "wellbeing_relationships",
    purpose: "A gentle weekly pause that keeps you honest with yourself.",
    description:
      "Ten honest minutes a week: how you actually are, what drained you, what helped. Over a month the notes show patterns — and one small thing worth adjusting. No streaks, no scores, just noticing.",
    outcome:
      "Ten honest minutes a week that show how you actually are — and what to adjust.",
    suitedFor: [
      "You want to know how you actually are, not just how busy you are",
      "You can protect ten honest minutes once a week",
      "You'd rather notice patterns than fix everything at once",
      "You don't want streaks, scores or pressure — just a regular pause",
    ],
    prepare: [
      "A day and time that will genuinely happen each week",
      "Three questions you're willing to answer honestly",
      "A quiet spot, and ten minutes that belong to nobody else",
      "A place to keep the answers so a month of them can be read together",
    ],
    milestones: [
      {
        id: "set_up",
        title: "Set up your check-in",
        description: "Pick the day, the place and your three questions.",
      },
      {
        id: "weekly_rounds",
        title: "Run four weekly rounds",
        description: "The pause happens every week, even the bad ones.",
      },
      {
        id: "notice_patterns",
        title: "Notice the patterns",
        description: "Read a month of notes and name what repeats.",
      },
      {
        id: "adjust",
        title: "Adjust one thing",
        description: "Change one small thing and see what shifts.",
      },
    ],
    activities: [
      { id: "pick_slot", title: "Pick a day and time that will really happen", milestoneId: "set_up" },
      { id: "choose_questions", title: "Choose your three honest questions", milestoneId: "set_up" },
      { id: "answer_weekly", title: "Answer them each week in writing", milestoneId: "weekly_rounds" },
      { id: "note_energy", title: "Note energy and mood in a line", milestoneId: "weekly_rounds" },
      { id: "review_month", title: "Review the month's notes together", milestoneId: "notice_patterns" },
      { id: "name_pattern", title: "Name one repeating pattern", milestoneId: "notice_patterns" },
      { id: "small_adjustment", title: "Choose one small adjustment", milestoneId: "adjust" },
    ],
    suggestedDuration: "A weekly rhythm — try it for four weeks",
    suggestedDurationWeeks: 4,
    addedAt: "2026-12-01",
    featured: true,
  },
  {
    slug: "reconnect-with-someone",
    name: "Reconnect With Someone Who Matters",
    categoryId: "wellbeing_relationships",
    purpose: "Close the distance with someone you've been meaning to reach.",
    description:
      "You know the person. This template turns 'I should really message them' into a message sent, a conversation had and a next contact on the calendar — without pressure or grand gestures.",
    outcome:
      "A real conversation had — and a next contact on the calendar.",
    suitedFor: [
      "There's someone you've been meaning to message for weeks — or years",
      "You know why they matter but never find the right moment",
      "You'd rather send a simple honest message than a grand gesture",
      "You're prepared to listen more than you talk when you do connect",
    ],
    prepare: [
      "The one person you'll start with — specific, not 'people in general'",
      "A line or two on why you're reaching out now",
      "A simple suggestion for talking or meeting, low effort for both of you",
      "Room in your calendar for the next contact once it happens",
    ],
    milestones: [
      {
        id: "choose_person",
        title: "Choose the person",
        description: "Be specific about who and why they matter.",
      },
      {
        id: "reach_out",
        title: "Reach out",
        description: "Send the message — simple, honest, no agenda.",
      },
      {
        id: "conversation",
        title: "Have the conversation",
        description: "Meet or talk; listen more than you speak.",
      },
      {
        id: "keep_open",
        title: "Keep the door open",
        description: "Put the next contact on the calendar before life happens.",
      },
    ],
    activities: [
      { id: "write_why", title: "Write down why they matter to you", milestoneId: "choose_person" },
      { id: "send_message", title: "Send the first message", milestoneId: "reach_out" },
      { id: "suggest_meet", title: "Suggest a simple way to talk or meet", milestoneId: "reach_out" },
      { id: "listen_first", title: "Listen more than you talk", milestoneId: "conversation" },
      { id: "next_contact", title: "Put the next contact in your calendar", milestoneId: "keep_open" },
    ],
    suggestedDuration: "About two weeks",
    suggestedDurationWeeks: 2,
    addedAt: "2026-12-08",
    featured: false,
  },
];
