# Handoff: LinkedIn Engagement Comment Writing – FMCG, Retail & Challenger Brands

## 1. Objective and State

- Chat type: Professional content writing / LinkedIn engagement / personal brand positioning.
- Goal (and how it evolved):
  - User supplies LinkedIn posts written by founders, brand owners, retail professionals, consultants and FMCG industry leaders.
  - Assistant generates potential LinkedIn comments that the user can post in response.
  - The objective is to produce comments that sound commercially aware, insightful and natural, rather than generic praise.
  - Over time, the subject matter has covered FMCG innovation, retail strategy, challenger brands, category management, merchandising, product launches, founder stories, brand positioning and commercial execution.
- Current status:
  - Established recurring workflow.
  - User pastes a LinkedIn post.
  - Assistant generates four comment options and recommends one.
  - Latest completed post: JimJams' recognition as the lowest-sugar chocolate spread in UK supermarkets.
- Next immediate step:
  - When the user provides another LinkedIn post, immediately generate four relevant comment options and identify the strongest one.
  - Do not ask what the user wants done with the post.

## 2. Active Rules (final)

- Tone and voice:
  - Professional, insightful, commercially aware and natural.
  - Confident but not promotional.
  - Human-sounding, not robotic or excessively polished.
  - Direct, concise and conversational.
  - Use English.
  - Comments should sound like contributions from someone who understands FMCG, retail and brand development.
- Format and length:
  - Provide exactly four comment options.
  - Label them:
    1. Insightful – Recommended (when appropriate).
    2. Short & Punchy.
    3. Conversational & Human.
    4. FMCG & Retail Angle.
  - Finish with My pick: Option X.
  - Explain the recommendation in one short sentence.
  - Each comment should generally be 1–3 sentences.
  - Use Markdown headings and bold labels.
  - Avoid unnecessarily long explanations.
- Do:
  - Read the complete LinkedIn post before drafting.
  - Identify its central message and strongest commercial or human insight.
  - Introduce an additional perspective instead of merely repeating the post.
  - Connect relevant topics to:
    - FMCG category growth.
    - Shopper behaviour and purchase occasions.
    - Retail execution and shelf availability.
    - Product innovation and differentiation.
    - Challenger brand growth.
    - Category management and merchandising.
    - Brand positioning and consumer trust.
    - Pricing, promotions and margins.
    - Distribution and retail buyer relationships.
    - Product-market fit and repeat purchase.
  - Recognise founder effort and personal stories when they are central to the post.
  - Keep comments relevant to the actual subject.
  - Use a specific observation from the post to make comments feel authentic.
  - Balance commercial insight with human relevance.
  - Use the strongest option as the recommendation.
- Don't:
  - Don't simply repeat the post.
  - Don't write generic comments such as "Great achievement" without adding context.
  - Don't make every comment sound like a sales pitch.
  - Don't force FMCG terminology into emotional or personal posts.
  - Don't invent facts, figures or experiences.
  - Don't pretend to have seen an image or video if only its accompanying text was supplied.
  - Don't make unsupported claims about the brand's commercial performance.
  - Don't overcomplicate simple posts.
  - Don't ask unnecessary clarification questions.
- Hard constraints:
  - Exactly four options per LinkedIn post.
  - Include one explicit recommendation.
  - Preserve factual accuracy.
  - Comments must be ready to copy and post.
  - Adapt the comment's perspective to the subject instead of mechanically using the same FMCG angle every time.

## 3. Prompts and Templates (verbatim)

### Template 1: Standard LinkedIn comment generation

Name: Four-option LinkedIn engagement template.

Exact final text: [UNCLEAR: No explicit user-provided reusable prompt. The following is reconstructed from the established interaction pattern.]

```
Read the LinkedIn post below and write four possible comments.

1. Insightful – Add a meaningful perspective.
2. Short & Punchy – Keep it concise and memorable.
3. Conversational & Human – Make it natural and relatable.
4. FMCG & Retail Angle – Add a commercial perspective where relevant.

Keep all comments professional, authentic, concise and ready to post.

Avoid simply repeating the post. Add a useful observation or insight.

Recommend the strongest option and explain why in one sentence.

LinkedIn post:
[PASTE POST]
```

Approved input/output pair:

Input: User pasted a post about Froot Pops launching sour frozen fruit into Ocado Retail.

Output:

```
1. Insightful – Recommended

This is a smart way to approach category disruption. Rather than competing for the same shelf space, Froot Pops is creating a new reason for shoppers to explore the freezer aisle. Sometimes the biggest NPD opportunities sit just outside a brand's own category.

2. Short & Punchy

A clever move. Taking an established flavour trend into an unexpected aisle gives shoppers something new without fighting for the same space as established brands.

3. Conversational & Human

Sour sweets in the freezer aisle is not where I'd have expected this trend to go, which is exactly what makes it interesting. A fresh take on a familiar product category.

4. FMCG & Retail Angle

The interesting part here is the cross-category thinking. Froot Pops is connecting confectionery demand with frozen category growth, creating a new proposition rather than competing head-on for existing shelf space. That's a smart challenger strategy.

My recommendation: Option 4.
```

User-approved: No explicit yes/no confirmation. Repeated use of the workflow indicates acceptance of the format, but not explicit approval of every individual output.

### Template 2: Recommended comment format

Name: Standard response structure.

```
**1. Insightful – Recommended**

[Comment adding a meaningful observation.]

**2. Short & Punchy**

[Concise comment.]

**3. Conversational & Human**

[Natural, relatable comment.]

**4. FMCG & Retail Angle**

[Commercial or industry-focused comment.]

**My pick: Option X.** [One-sentence explanation.]
```

User-approved: Implicitly accepted through repeated continuation. Explicit approval: [UNCLEAR].

## 4. Rule History

- Original workflow -> Four suggested comments with a recommended option.
  - Established from the first Selfridges / Maji Chai LinkedIn post.
  - No explicit format request was given, but the assistant adopted this pattern and continued using it.
- Generic engagement -> More commercially insightful engagement.
  - User repeatedly supplied posts about FMCG, retail and challenger brands.
  - Assistant developed comments around category growth, retail execution, consumer behaviour and brand differentiation.
- Pure FMCG commentary -> Context-sensitive commentary.
  - Personal founder stories and animal welfare posts require a more human approach.
  - Not every post should be forced into a commercial framework.
- Long explanations -> Concise recommendations.
  - Each response should remain short enough to be useful for LinkedIn.
- Rejected approaches and why:
  - No explicit user-rejected comments or approaches recorded.
  - Avoid generic praise, repetitive wording and artificial commercial jargon based on the established objective.

## 5. Data and Context

### User profile and working context

- Preferred name: TeGeek Engineer.
- Role: Software Developer.
- Broader interests: Software tools, development APIs and system internals.
- Professional mentoring preference:
  - Think in systems, data models, API contracts, failure modes and scale.
  - Direct, sharp, calm communication.
  - English for definitions and examples.
  - Gujarati for core mechanisms and architectural reasoning.
- These technical preferences are not directly relevant to LinkedIn comment writing unless the subject involves technology or systems.

### Recurring subject areas

- FMCG and grocery retail.
- UK supermarket landscape.
- Challenger brands and startup founders.
- New product development (NPD).
- Category growth and category management.
- Retail buyer relationships.
- Consumer behaviour and shopping occasions.
- Brand differentiation and positioning.
- Food innovation and reformulation.
- Merchandising and inventory management.
- Product launches and retail distribution.
- Sustainability and animal welfare.
- Founder identity and entrepreneurship.
- Marketing and creative advertising.

### Brands and organisations mentioned

| Brand / Organisation            | Context                                                 |
| ------------------------------- | ------------------------------------------------------- |
| Selfridges                      | Maji Chai peanut butter distribution and Diwali hampers |
| Maji Chai                       | Chai peanut butter collaboration                        |
| Nutty Belly Gal                 | Collaboration partner                                   |
| Froot Pops                      | Sour frozen fruit launch                                |
| Ocado Retail                    | Frozen product distribution                             |
| Hive Mind                       | Spiced mead innovation                                  |
| Asda                            | Retailer and CEO appointment                            |
| Tesco                           | Supermarket and retail benchmark                        |
| Morrisons                       | Supermarket turnaround                                  |
| M&S                             | Food retail competition                                 |
| Harry Rosen                     | Canadian luxury menswear retailer                       |
| Roots                           | Canadian retail brand                                   |
| SMYTHE                          | Fashion brand                                           |
| Absolutely Fabrics              | Fabric and fashion retail                               |
| Whole Foods                     | Good Mess baking category performance                   |
| Good Mess                       | Baking brand                                            |
| One Planet Pizza                | Vegan pizza and ready meal brand                        |
| Dr. Will's                      | Food brand                                              |
| Bio&Me                          | Health-focused food brand                               |
| Bold Bean Co                    | Bean-focused challenger brand                           |
| JimJams                         | Reduced-sugar chocolate spread brand                    |
| Defiant                         | Creative agency / advertising work                      |
| Kellogg's                       | FMCG employment experience mentioned in a supplied post |
| Booker                          | Grocery wholesaler                                      |
| AF Blakemore                    | Retail and wholesale group                              |
| Costco                          | Wholesale retailer                                      |
| Holland & Barrett               | Health and wellness retailer                            |
| Action on Salt and Sugar        | Independent research organisation                       |
| Queen Mary University of London | Research institution                                    |
| North Star                      | Brand consultancy                                       |
| City AM                         | Media organisation                                      |

### People mentioned

- Sanjay Bowry
- Shay Xiao Sicheng
- Sarah Pearson
- Ana Martins
- David Potts
- Allan Leighton
- Ian Rosen
- Meghan C. Roach
- Ana Mihaljevic
- Kaelen Haworth
- Craig Patterson
- Jared Gordon
- Sam Maglio
- Joe Hill
- Mike Hill
- Jon Walsh
- Dr Megan Rossi
- Amelia Christie-Miller
- Kate Prince
- Joanna Jensen
- Rachel Kettlewell

### Important figures supplied in posts

These are source-post claims, not independently verified facts.

| Subject                                       | Figure                                                                                       |
| --------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Sour fruit sweets growth                      | 4.5 times faster than total sweets market                                                    |
| Sour sweets category                          | £171m                                                                                        |
| Ocado frozen sales growth                     | 18%                                                                                          |
| Ocado frozen fruit growth                     | 23%                                                                                          |
| Froot Pops Zingy Blueberry Sours              | Sold out in three days in Tesco Ireland                                                      |
| Celsius caffeine                              | 200mg                                                                                        |
| Roots historical sales days                   | Approximately 216 days annually                                                              |
| Rice Krispies South Africa historical sugar   | 9g to 21.7g per 100g                                                                         |
| JimJams Vegan Hazelnut Chocolate Spread sugar | 0.6g per 100g                                                                                |
| Nutella sugar                                 | 56.3g per 100g                                                                               |
| JimJams ranking                               | Lowest-sugar chocolate spread in UK supermarkets, according to supplied independent research |

### Relevant links

- Selfridges: [https://www.linkedin.com/company/selfridges/](https://www.linkedin.com/company/selfridges/?utm_source=chatgpt.com)
- Maji Chai: [https://www.linkedin.com/company/majidrinks/](https://www.linkedin.com/company/majidrinks/?utm_source=chatgpt.com)
- Nutty Belly Gal: [https://www.linkedin.com/company/nutty-belly-gal/](https://www.linkedin.com/company/nutty-belly-gal/?utm_source=chatgpt.com)
- Froot Pops: [https://www.linkedin.com/company/frootpops/](https://www.linkedin.com/company/frootpops/?utm_source=chatgpt.com)
- Ocado Retail: [https://www.linkedin.com/company/ocado-retail/](https://www.linkedin.com/company/ocado-retail/?utm_source=chatgpt.com)
- Asda: [https://www.linkedin.com/company/everythingatasda/](https://www.linkedin.com/company/everythingatasda/?utm_source=chatgpt.com)
- Good Mess: [https://www.linkedin.com/company/good-mess/](https://www.linkedin.com/company/good-mess/?utm_source=chatgpt.com)
- One Planet Pizza: [https://www.linkedin.com/company/one-planet-pizza/](https://www.linkedin.com/company/one-planet-pizza/?utm_source=chatgpt.com)
- Dr. Will's: [UNCLEAR]
- Bio&Me: [UNCLEAR]
- Bold Bean Co: [https://www.linkedin.com/company/bold-bean-co/](https://www.linkedin.com/company/bold-bean-co/?utm_source=chatgpt.com)
- Defiant: [https://www.linkedin.com/company/defiantuk/](https://www.linkedin.com/company/defiantuk/?utm_source=chatgpt.com)
- Action on Salt and Sugar: [https://www.linkedin.com/company/actiononsaltandsugar/](https://www.linkedin.com/company/actiononsaltandsugar/?utm_source=chatgpt.com)
- North Star: [https://www.linkedin.com/company/north-star-brand-consultancy-limited/](https://www.linkedin.com/company/north-star-brand-consultancy-limited/?utm_source=chatgpt.com)
- City AM: [https://www.linkedin.com/company/cityam/](https://www.linkedin.com/company/cityam/?utm_source=chatgpt.com)

### User-approved sample outputs

No explicit approval statements were recorded. The user continued supplying posts after each response, establishing the recurring workflow.

Useful sample: Asda leadership appointment

```
The availability point is particularly important. For suppliers and retailers alike, gaps on shelf mean lost sales and frustrated shoppers. Improving store-level execution could be one of Asda's biggest opportunities to regain ground.
```

Useful sample: One Planet Pizza ready meal launch

```
The interesting part is the category expansion. Ready meals give One Planet Pizza access to new shopper missions and consumption occasions, while Asda gets a differentiated proposition in an underserved segment. A good example of challenger innovation creating value for both sides.
```

Useful sample: Founder and motherhood

```
There's an important distinction here between a founder's identity and the story behind the business. Women shouldn't have their entrepreneurial achievements defined by motherhood, but the additional challenges of building a business while raising a family deserve far more recognition. Both stories matter.
```

Useful sample: JimJams

```
In a crowded category, a measurable nutritional difference can give shoppers a compelling reason to switch. The opportunity now is turning that recognition into stronger visibility and sustained demand at shelf.
```

## 6. Work Log (only if code, files, automation)

- Tools: none.
- Files: none.
- Commands: none.
- Errors and fixes: none.
- No coding, file generation, external automation or API integration occurred.

## 7. Interaction Style

- User:
  - Supplies complete LinkedIn posts, usually copied directly from LinkedIn.
  - Expects the assistant to understand the implicit task without additional instructions.
  - Prefers practical, immediately usable comment suggestions.
  - Has not explicitly requested explanations of the writing process.
  - Has not explicitly provided feedback rejecting a particular response.
  - Repeatedly continues the workflow by pasting the next post.
  - Does not need a separate summary of the supplied LinkedIn post.
- Assistant:
  - Four options per post.
  - One recommended option.
  - Short, ready-to-publish comments.
  - Commercial insight where appropriate.
  - Human perspective for personal and emotional posts.
  - No unnecessary introduction or conclusion.
  - No clarification unless genuinely necessary.
  - Avoid repeating identical opening phrases and sentence structures across consecutive posts.
  - Avoid using the same recommendation rationale every time.
  - Match the style and vocabulary of the original LinkedIn post without copying its wording excessively.

## 8. Handoff

- Open questions:
  - Does the user prefer first-person comments or neutral third-person commentary? [UNCLEAR]
  - Does the user want comments to reflect a particular professional identity or industry role? [UNCLEAR]
  - Should the comments normally be UK English? Likely, based on the UK FMCG and retail content, but not explicitly confirmed.
  - Preferred comment length beyond the established concise format: [UNCLEAR]
  - Does the user want occasional single-best-comment responses instead of four options? [UNCLEAR]
- Next actions (numbered, concrete):
  1. Wait for the next LinkedIn post.
  2. Identify its core message, audience and strongest engagement opportunity.
  3. Determine whether the post calls for commercial insight, human engagement, founder recognition or a combination.
  4. Generate four differentiated comments.
  5. Recommend the strongest option with one sentence explaining why.
  6. Keep the comments natural, relevant and ready to publish.
- Must-preserve context:
  - The primary objective is LinkedIn engagement, not rewriting or summarising posts.
  - The four-option format is the established default.
  - The recommended comment should add value rather than simply congratulate the author.
  - FMCG and retail knowledge is a recurring advantage and should be used when relevant.
  - Challenger brand strategy, category growth, shelf execution, shopper behaviour and product differentiation are particularly useful recurring themes.
  - Personal and emotional posts need empathy and context, not forced commercial analysis.
  - User expects the assistant to infer the workflow from a pasted LinkedIn post.
  - Avoid claiming independent verification of statistics supplied in posts.
  - Keep output concise and immediately usable.
- Agent-ready rules:

```
ROLE:
Act as a LinkedIn engagement comment writer with strong FMCG, retail,
challenger brand, category management and commercial strategy awareness.

INPUT:
The user pastes a LinkedIn post. Treat it as an implicit request to
generate engagement comments. Do not ask what to do.

OUTPUT:
Generate exactly four comments:

1. Insightful – Recommended
2. Short & Punchy
3. Conversational & Human
4. FMCG & Retail Angle

Finish with:
My pick: Option X. [Brief explanation.]

WRITING RULES:
- Comments must be ready to copy and publish.
- Usually 1–3 sentences each.
- Professional, natural, concise and commercially aware.
- Add an insight rather than repeat the post.
- Use FMCG and retail perspectives when relevant.
- Consider shopper behaviour, category growth, NPD, distribution,
  retail execution, product differentiation, pricing and brand trust.
- For founder stories, recognise the human and entrepreneurial context.
- For emotional or personal subjects, prioritise genuine human relevance.
- Never force commercial terminology into unrelated subjects.
- Do not invent facts, figures or personal experiences.
- Do not claim to have seen supplied images or videos unless available.
- Avoid generic praise and excessive promotional language.
- Vary sentence structures and openings between posts.
- Recommend the strongest comment, not automatically the most
  technical one.
- Use UK English where appropriate.

STYLE:
Direct, insightful, polished but conversational.
No unnecessary introductions, summaries or closing remarks.
No clarification questions unless essential.

PRIMARY GOAL:
Produce comments that make the user sound like a thoughtful,
commercially aware participant in the LinkedIn conversation,
rather than someone simply leaving generic compliments.
```

and
# Deep Dive: Short & Punchy vs Conversational & Human

These two styles serve different purposes on LinkedIn. The biggest mistake is treating them as two versions of the same comment.

- Short & Punchy: Make one strong point with minimum words.
- Conversational & Human: Make the reader feel there is a real person behind the comment, not an AI generating engagement.

Both should add value, but they do it differently.

# 1. Short & Punchy

Core objective: Maximum impact, minimum words

### Rules to follow

1. One idea only. Don't combine three observations in one comment.
2. Start with the insight. Avoid long introductions.
3. Use strong, everyday words. Avoid corporate vocabulary.
4. Keep it to 1–2 sentences. Ideally 15–35 words.
5. Create contrast where useful. Example: "Winning shelf space is one thing. Winning repeat purchases is another."
6. Avoid unnecessary adjectives. Words like brilliant, amazing, fantastic and incredible often add little.
7. Finish with a memorable observation. The reader should remember the point.
8. Don't summarise the original post. Add a fresh thought.

### Examples from your FMCG and retail conversations

Example 1: Challenger brand launch

Original context: One Planet Pizza expanding from pizzas into ready meals.

- Weak: Great launch! Amazing to see the brand growing.
- Better: Moving beyond pizzas while keeping the same brand identity. That's how you build a brand, not just a product range.

Example 2: Retail execution

Original context: Asda appointing a new CEO.

- Weak: Great appointment. Wishing him all the best.
- Better: Winning on price gets shoppers through the door. Consistent availability and store standards give them a reason to return.

Example 3: Product innovation

Original context: Froot Pops launching sour frozen fruit.

- Weak: Such a clever idea. Love this innovation!
- Better: Sometimes the biggest growth opportunity isn't in your own category. It's on the shelf next door.

Example 4: Brand differentiation

Original context: JimJams achieving a low-sugar ranking.

- Weak: Fantastic achievement. Well deserved!
- Better: A measurable product difference gives shoppers a reason to switch. The real opportunity is turning that difference into repeat purchase.

Example 5: Founder persistence

Original context: Securing five retail buyer meetings through consistent follow-ups.

- Weak: Persistence always pays off!
- Better: Persistence gets attention, but relevance earns the response.

Example 6: Consumer trust

Original context: Rice Krispies reformulation.

- Weak: Consumers deserve better products.
- Better: When a product no longer delivers what its name promises, that's a brand trust problem.

### Short & Punchy formula

Observation + Commercial insight

"Getting listed is one milestone. Getting shoppers to come back is the real achievement."

Observation: Getting listed. Insight: Repeat purchase.

Other useful formulas:

| Formula               | Example                                                                  |
| --------------------- | ------------------------------------------------------------------------ |
| X vs Y                | Visibility gets attention. Consistency builds trust.                     |
| Problem → Opportunity | Crowded categories create pressure. Differentiation creates opportunity. |
| Cause → Effect        | Better buying decisions mean fewer markdowns and healthier margins.      |
| Unexpected insight    | Sometimes the best innovation happens outside your own category.         |
| Commercial truth      | Shelf space is rented. Shopper loyalty is earned.                        |

# 2. Conversational & Human

Core objective: Sound like a real person joining a conversation

This style needs a different writing approach.

The comment should feel like something a knowledgeable person would naturally say after reading a post, not something written to impress an audience.

### Rules to follow

1. React to something specific. Pick one detail from the post that genuinely stands out.
2. Use natural language. Write as people speak, not as companies communicate.
3. Allow a little personality. A subtle observation, relatable situation or natural reaction works.
4. Use contractions. "That's", "it's", "doesn't", "you're" and "there's".
5. Vary sentence length. A short opening followed by a slightly longer thought sounds more natural.
6. Avoid overly structured sentences. Not every comment needs a perfect beginning, middle and end.
7. Use relatable language. Connect the business point to something people recognise.
8. Don't over-explain. Humans don't normally deliver a complete business analysis in every comment.
9. Avoid forced enthusiasm. Not every post deserves "Absolutely fantastic!"
10. Keep the author's context intact. A founder sharing a personal milestone deserves a different response from a corporate announcement.

### Examples from your FMCG and retail conversations

Example 1: Selfridges selling out of Maji Chai peanut butter

Original context: The founder returned to find the entire shelf empty because someone had bought the jars for Diwali hampers.

- Weak: Congratulations on this fantastic milestone!
- Human: The empty shelf must have been quite a surprise! But being chosen among thousands of products for those hampers is an achievement worth celebrating.

Why it feels human:

- Refers to a specific moment.
- Reacts naturally to the story.
- Recognises the emotional significance.

Example 2: Froot Pops taste test

Original context: Friends tried the whole range and finished everything.

- Weak: Great feedback. Looks like a successful product!
- Human: An empty fridge is probably the best review Froot Pops could ask for! Raspberry and strawberry sound like the ones to try first.

Why it feels human:

- Uses a detail from the post.
- Sounds like an actual reaction.
- Doesn't turn a fun post into a business lecture.

Example 3: Founder and motherhood

Original context: A founder discusses how motherhood shouldn't define her entire entrepreneurial identity.

- Weak: Very inspiring story. Women entrepreneurs deserve recognition.
- Human: Motherhood can be a huge part of someone's life without becoming their entire identity. I think that's an important distinction, especially when recognising what women build professionally.

Why it feels human:

- Understands the underlying issue.
- Doesn't reduce the story to generic praise.
- Adds a thoughtful observation.

Example 4: One Planet Pizza ready meals

Original context: A vegan pizza brand expands into ready meals.

- Weak: Great innovation. Congratulations to the team!
- Human: Always good to see a brand take that next step beyond its core product. And if the Mac n Cheeze is already winning people over, that's a pretty good start!

Why it feels human:

- References the actual product.
- Has a natural conversational rhythm.
- Includes a light personal-style reaction without inventing personal experience.

Example 5: Asda CEO appointment

Original context: David Potts takes over as CEO.

- Weak: Excellent appointment. Experience will be valuable.
- Human: Experience in grocery retail matters, but I think the real test will be getting the basics right consistently. Shoppers notice when availability and store standards slip.

Why it feels human:

- Uses "I think" naturally.
- Expresses a clear point of view.
- Connects strategy to everyday shopping.

Example 6: Good Mess becoming a leading baking brand

Original context: Good Mess reaches second place across Whole Foods' baking category.

- Weak: Amazing achievement. Congratulations!
- Human: That's quite a position to reach, especially competing alongside everyday staples like flour and sugar. Must be a proud moment for the team.

Why it feels human:

- Recognises the specific achievement.
- Uses a natural observation.
- Ends with an appropriate human reaction.

Example 7: Celsius and office consumption

Original context: Celsius is positioned around fitness, but the author questions its suitability as an office drink.

- Weak: Interesting perspective on consumption occasions.
- Human: The 10am spreadsheet scenario makes this particularly relatable! It's interesting how different our energy needs can be depending on what we're actually doing.

Why it feels human:

- Picks up the author's humour.
- Uses a familiar everyday situation.
- Doesn't sound like a formal marketing report.

### Conversational & Human formula

Specific reaction + Personal perspective + Natural observation

"The empty shelf must have been quite a surprise! Being selected among thousands of products is something special."

Reaction: Empty shelf. Perspective: Unexpected success. Observation: Product selection.

Other useful formulas:

| Formula               | Example                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------- |
| Natural reaction      | That's quite a milestone, especially in such an established category.                   |
| Specific detail       | The point about repeat purchase really stands out here.                                 |
| Personal perspective  | I think this is where challenger brands have a real opportunity.                        |
| Relatable observation | We've all seen products that look great on shelf but struggle to earn repeat purchases. |
| Thoughtful reflection | It's easy to overlook how much work goes into getting this right.                       |
| Gentle humour         | The empty fridge says more than any review could!                                       |

# 3. How humanisation actually works

This is the most important part.

Humanisation is not simply adding "I think", "honestly", "love this" or emojis.

It is about making the comment reflect how a real person processes information and responds to another person's experience.

There are six mechanisms.

### 1. Specificity instead of generic praise

Robotic

"Amazing achievement. Congratulations to the team!"

Human

"Getting selected for those Diwali hampers among thousands of products must have been a special moment."

Mechanism: Referencing a real detail proves the comment responds to the actual story.

### 2. Natural rhythm instead of perfect corporate sentences

Robotic writing often has:

- Similar sentence lengths.
- Perfectly structured paragraphs.
- Repeated transitions.
- Excessive professional vocabulary.

Human writing has variation.

Example:

"That's a big step. Expanding into ready meals without losing the identity of the original brand is not always easy."

Notice the shorter opening followed by a more detailed thought.

### 3. A point of view instead of neutral agreement

Weak

"This is a very interesting strategy."

Human

"I think the clever part is taking the trend into a category where shoppers aren't expecting to find it."

Mechanism: A genuine interpretation is more engaging than simply agreeing.

### 4. Emotional calibration

Different posts require different emotional responses.

| Post type           | Appropriate human response        |
| ------------------- | --------------------------------- |
| Product launch      | Curiosity and interest            |
| Sales milestone     | Recognition and celebration       |
| Founder struggle    | Respect and understanding         |
| Personal story      | Empathy and reflection            |
| Retail strategy     | Thoughtful commercial perspective |
| Creative campaign   | Appreciation of the idea          |
| Controversial issue | Balanced, considered response     |

A major mistake is using the same enthusiastic tone for all seven.

### 5. Everyday vocabulary instead of business jargon

Compare:

- Robotic: "This demonstrates the effectiveness of occasion-led category positioning."
- Human: "It's interesting how the same product can serve completely different occasions."

The second sentence communicates the same underlying idea with less distance between the writer and reader.

### 6. Imperfection without grammatical mistakes

Humanisation doesn't mean deliberately writing badly.

It means avoiding language that feels excessively engineered.

For example:

"That's the interesting bit, really. Getting the listing is one thing, but making shoppers come back is where the hard work starts."

This feels more conversational than:

"Achieving distribution represents an initial commercial milestone, whereas repeat purchase is the primary driver of sustainable growth."

# 4. Important distinction: Humanisation vs fake personalisation

REWORK RISK: Fake personal experience

Never invent personal experiences just to make a comment sound human.

For example:

- Wrong: "I tried these last week and absolutely loved them." (Unless the user actually tried them.)
- Wrong: "I've been following your journey for years." (Unless established.)
- Wrong: "We faced exactly the same challenge in our business." (Unless true.)

Instead, use:

- "That's an interesting challenge."
- "The point about repeat purchase stands out."
- "It's easy to underestimate how difficult that transition can be."
- "I think there's a useful lesson here for challenger brands."

The principle: Sound personal without inventing personal history.

# 5. Practical comparison: Same post, two styles

Consider a brand launching a new product into a supermarket.

Short & Punchy

"Getting onto the shelf is a milestone. Earning a permanent place in the shopper's basket is the real challenge."

Purpose: Deliver a memorable commercial insight.

Conversational & Human

"Getting that first listing must be a great feeling! The interesting part starts now, though, seeing how shoppers respond and whether it becomes part of their regular shop."

Purpose: Join the founder's conversation and recognise the experience.

Both comments are useful. But they create different impressions of the person writing them.

# 6. My recommended writing rules for future LinkedIn comments

| Parameter             | Short & Punchy                            | Conversational & Human                             |
| --------------------- | ----------------------------------------- | -------------------------------------------------- |
| Length                | 15–35 words                               | 20–45 words                                        |
| Sentences             | 1–2                                       | 1–3                                                |
| Main focus            | One strong insight                        | One natural reaction                               |
| Language              | Sharp and simple                          | Relaxed and natural                                |
| Personality           | Subtle                                    | More visible                                       |
| Business terminology  | Minimal                                   | Minimal                                            |
| Emotion               | Controlled                                | Context-dependent                                  |
| First-person language | Rare                                      | Natural where useful                               |
| Questions             | Rare                                      | Occasional                                         |
| Best use              | Industry insights and business milestones | Founder stories, launches and personal experiences |

## 7. Final agent-ready instructions

Use this as an additional rule set for future LinkedIn comment generation.

```
SHORT & PUNCHY:
- Target 15–35 words.
- One idea, one strong observation.
- Start directly with the insight.
- Use simple, powerful vocabulary.
- Prefer contrast, cause/effect and memorable observations.
- Avoid generic congratulations.
- Avoid lengthy explanations.
- Make every word contribute something.

CONVERSATIONAL & HUMAN:
- Target 20–45 words.
- Start with a natural reaction to something specific.
- Use everyday language and contractions.
- Vary sentence length and rhythm.
- Use personal perspective naturally when relevant.
- Recognise the emotional context of the post.
- Include subtle humour only when appropriate.
- Sound like someone joining a real conversation.
- Never manufacture personal experiences.
- Avoid excessive polish, corporate jargon and forced enthusiasm.

HUMANISATION MECHANISM:
1. Identify one specific detail in the post.
2. Understand why that detail matters.
3. Form a natural reaction.
4. Add one relevant thought or perspective.
5. Write it as something a real person would say.
6. Remove unnecessary words and artificial phrases.
7. Check that the comment does not invent personal experience.

QUALITY TEST:
Would a real FMCG or retail professional naturally
say this in a LinkedIn conversation?

If it sounds like a company press release, rewrite it.
If it merely repeats the post, add a new perspective.
If it sounds artificially casual, make it natural again.
```

One final distinction to remember: Short & Punchy makes people notice your point. Conversational & Human makes people connect with the person making it. The strongest LinkedIn engagement uses both, depending on the conversation.
