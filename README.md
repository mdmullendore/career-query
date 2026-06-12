# career-query

The goal of this repo is to build a tool that will help someone land their dream job. It should be able to except an industry and a job title and return a list of companies that are hiring for that job title in that industry. It should not reference major job sites like indeed or linkedin, but rather use a more direct approach to finding the companies that are hiring for that job title in that industry.

The goal is to have this tool be able to be hosted on vercel and be on a timer to scrape the web for new jobs and notify the user via email. 

Technologies to use:
- Node.js
- Express
- Resend Email (for notifications)
- PostgreSQL (Neon)
- Playwright (for scraping the web)
- Vercel (for hosting)

The app should be able to be put on a timer to scrape the web for new jobs and notify the user via email (e.c. every 2 hours 7am to 7pm MT). One should be able to add and remove industries and job titles to the app.