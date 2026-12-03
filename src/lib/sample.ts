/**
 * Built-in demo documents, so the whole flow can be shown without hunting
 * for files. The submission is deliberately incomplete: comparing it against
 * the case yields a realistic mix of done, partial and missing.
 */

function isoDate(daysFromNow: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  return date.toISOString().slice(0, 10);
}

export const SAMPLE_CASE_NAME = "sample-case-greengrocer.md";
export const SAMPLE_WORK_NAME = "sample-submission-draft.md";

export function sampleCase(): string {
  return `# Case: GreenGrocer — Smart Ordering Platform

Course: Software Engineering Project (SE-204)
Client: GreenGrocer B.V., a chain of 14 neighbourhood supermarkets

## Background
GreenGrocer store managers still place their daily fresh-produce orders by phone and
spreadsheet. This leads to over-ordering, food waste (about 9% of fresh stock is thrown
away) and empty shelves on busy days. GreenGrocer asks your team to design and build a
prototype of a web platform that helps store managers order smarter.

## What you must deliver
1. A written report (maximum 15 pages, excluding appendices) in PDF, written in English.
2. The report must contain a problem analysis that includes at least three interviews
   with stakeholders (store managers or suppliers).
3. A requirements overview using MoSCoW prioritisation, with at least 12 user stories.
4. A working prototype, deployed to a public URL, in which a store manager can log in,
   view suggested order quantities and adjust and submit an order.
5. The suggested order quantities must be based on at least 8 weeks of historical sales
   data. Explain the forecasting method you used and why.
6. An architecture diagram (C4 level 2 or comparable) and a short explanation of your
   main technology choices.
7. Automated tests with at least 70% line coverage on the backend; include the coverage
   report as an appendix.
8. A privacy and security section that explains how the platform complies with the GDPR.
9. A reflection of 300-500 words per team member on their own contribution.
10. All sources cited in APA 7 style.

Nice to have: a mobile-friendly layout, and a dashboard that shows how much food waste
was avoided.

## Planning and deadlines
- Project plan (max. 2 pages): hand in via the learning portal by ${isoDate(5)} at 17:00.
- Mid-term demo for the client: ${isoDate(16)}, 10:00-11:00, on campus (room B2.14).
- Draft report for peer review: ${isoDate(26)} before 23:59.
- Final report and prototype: ${isoDate(40)} at 17:00. Late submissions are not graded.
- Final presentation (15 minutes + 10 minutes Q&A): ${isoDate(45)} at 13:30.

## Assessment
Report 40%, prototype 35%, presentation 15%, reflection 10%. Every part must score at
least a 5.5 to pass the course.
`;
}

export function sampleWork(): string {
  return `# GreenGrocer Smart Ordering — Draft Report (team 7)

## 1. Introduction
GreenGrocer B.V. operates 14 supermarkets. Ordering fresh produce is done manually,
which causes roughly 9% waste. This report describes our analysis and the prototype we
are building.

## 2. Problem analysis
We interviewed two store managers (Utrecht Oost and Amersfoort Centrum). Both told us
that they order "on gut feeling" and that weekends and weather are the biggest sources
of error. A third interview, with a supplier, is planned but has not taken place yet.

## 3. Requirements
We prioritised the requirements with MoSCoW. So far we have written 14 user stories:
6 must-haves, 5 should-haves and 3 could-haves. Example: "As a store manager I want to
see a suggested order quantity per product so that I do not have to estimate it myself."
The full list is in appendix A.

## 4. Prototype
The prototype is built with Next.js and a PostgreSQL database and is deployed at
https://greengrocer-team7.example.app. Store managers can log in with e-mail and
password, see the suggested quantities per product, change them and submit the order.
The layout is responsive and works on a phone.

## 5. Forecasting
Suggested quantities are currently calculated as the average of the last 4 weeks of
sales for the same weekday. We still have to load the remaining historical data and
motivate the method.

## 6. Architecture
See figure 3 for the C4 container diagram. We chose Next.js because the team knows
React, and PostgreSQL because the sales data is relational.

## 7. Testing
We wrote unit tests for the ordering API. Current backend line coverage is 52%.

## 8. Sources
Parfitt, J., Barthel, M., & Macnaughton, S. (2010). Food waste within food supply
chains. Philosophical Transactions of the Royal Society B, 365(1554), 3065-3081.
`;
}
