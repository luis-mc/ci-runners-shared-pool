# Overview: prototype and app, 1300 px (dark)

Pixel figure (first 900 px off): 1300 px 18.0 %, 393 px 23.1 %. The figure stays high because boxes sit a few pixels
lower in the app (page header and shell are taller), which shifts everything below. The structure now matches.

Differences left, in order of the page:

1. Header line: "3 of 5 machines online" in the app, "4 of 5" in the prototype. The app counts the machine that is
   offline right now; the shell is not part of this page body.
2. Tabs and the key strip belong to the shell. The prototype key strip has a fifth entry "j / k Move"; the app strip
   stops at "Ctrl+K Commands". The strip is drawn by the shell, outside the Overview files. Not done here.
3. Needs you: 3 lines in the app, 2 in the prototype. The app derives the lines from the live job list (a
   repository waiting for a label gets its own line); the prototype list is fixed.
4. No runner fits: 6 in the app, 5 in the prototype. The console also counts jobs waiting on a machine that takes no
   jobs.
5. Board, octo/app: 13 jobs and 12 waiting in the app, 15 and 13 in the prototype. The prototype graph holds two jobs
   that its own job list does not have.
6. Doctor box: wraps to one more line in the app (narrower text column).
7. Links are solid links in the app. The prototype draws screens that are not built yet as dashed, disabled boxes.
8. Vertical offset: about 20 px at the page title, growing to about 60 px at the end of the page.

Same on both sides: Running 8, Starting 1, Queued 11, Minutes saved 1 384, Money saved $11.07, Best next change 5 with
190 min, Next to start 11 with the same three rows and times, Routing labels 6 (five shown), 5 machine cards with
the same CPU and Memory text, the board columns and finished counts, and the Jobs over time chart with `now 14:32`.
