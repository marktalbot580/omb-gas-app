/* In-app help guide. Plain topics, searchable, works offline.
   Each topic: t = title, k = extra search words, h = html (kept simple: paragraphs, numbered steps, bullets). */
const HELP = [
  { t: 'Getting started: set up your details first', k: 'setup first time business address gas safe number engineer signature logo settings tabs',
    h: `<p>Do this once, before your first certificate. Everything you enter here is printed on your PDFs.</p>
<p>Settings is a menu. Tap a line to open that page, or type in the <b>Search settings</b> box (for example bank, logo or VAT). Anything still missing is shown in orange.</p>
<ol><li>Tap the <b>cog</b> at the top right, next to the <b>?</b> button.</li>
<li>Open <b>Business details</b> and fill in your business name, address, telephone, email and Gas Safe Register number.</li>
<li>Open <b>Logos and engineer</b> and add your <b>company logo</b>, your <b>Gas Safe logo</b> and your <b>Engineer</b> name and Gas Safe ID.</li>
<li>On the <b>Money</b> tab, set your invoice number, VAT and payment terms, add your <b>bank details</b> (printed on invoices), and enter what you normally charge under <b>Prices</b> so invoices fill in for you.</li></ol>
<p>Until the business address, Gas Safe number and engineer details are filled in, the home screen shows a yellow reminder.</p>
<p><b>Your logo:</b> pick a file and the app trims the edges and sizes it to fill the square. Under the logo, <b>Logo background</b> lets you choose a White, Black or Clear tile behind it.</p>` },

  { t: 'Put the app on your phone’s home screen', k: 'install icon add to home screen iphone android safari chrome app',
    h: `<p>Installing it makes the app open full screen like any other app, and it keeps working with no signal.</p>
<p><b>iPhone (use Safari):</b></p>
<ol><li>Open app.ombgas.com in Safari.</li><li>Tap the <b>Share</b> button (square with an arrow).</li><li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>
<p><b>Android (use Chrome):</b></p>
<ol><li>Open app.ombgas.com in Chrome.</li><li>Tap the three dots at the top right.</li><li>Tap <b>Install app</b> (or <b>Add to Home screen</b>).</li></ol>` },

  { t: 'Oil boilers and OFTEC work', k: 'oil oftec kerosene tank cd10 cd11 cd12 cd14 ti133d cd30 landlord warning notice condensing work type',
    h: `<p>Oil heating engineers can switch the app to oil. Go to <b>Settings → Services you offer</b> and under <b>What work do you do?</b> tick <b>Oil</b> (and <b>Gas</b> if you do both). Then add your OFTEC registration number in <b>Settings → Business</b>.</p>
<p>Oil leaves out the gas safety record, gas boiler service and gas tools, and adds these records:</p>
<ul><li><b>Oil boiler service record</b>: service, commissioning or repair, with the checks, nozzle, pump pressure and flue gas readings</li><li><b>Oil tank check</b>: the tank, bund and oil supply pipework</li><li><b>Oil firing installation completion report</b></li><li><b>Landlord oil installation check record</b></li><li><b>Oil warning and advice notice</b></li><li><b>Oil tank spillage and fire risk assessment</b></li><li><b>Condensing oil boiler assessment</b></li></ul>
<p>These follow the headings of the usual OFTEC forms, but they are this app's own records. They have no OFTEC logo or serial number and they do not replace anything issued through OFTEC, such as a completion certificate used to notify Building Control. Check what your scheme requires.</p>
<p>Prices for the oil records go in <b>Settings → Prices</b>. The landlord check and boiler service show in <b>Annual checks due</b> once they are completed.</p>` },
  { t: 'Starting a new record', k: 'new gas safety boiler service legionella air conditioning quote visit forms draft hide records job sheet breakdown repair commissioning cleanse unvented cylinder several',
    h: `<p>On the <b>Today</b> screen tap the gold <b>New</b> button, then the type of job you are doing:</p>
<ul><li><b>Gas safety record</b> (landlord gas safety check)</li><li><b>Boiler service record</b></li><li><b>Breakdown / repair job sheet</b> (what you found and the work done, with photos)</li><li><b>Boiler commissioning checklist</b> (a new boiler fitted)</li><li><b>System cleanse record</b> (flush, cleaner, filter and inhibitor)</li><li><b>Unvented cylinder service record</b></li><li><b>Legionella risk assessment</b></li><li><b>Air conditioning commissioning</b></li><li><b>Boiler quote</b> (see <i>Boiler quotes</i>)</li></ul>
<p>Choosing one form opens it straight away. Doing more than one at the same property? Tap <b>Several forms at one visit</b> instead (see below).</p>
<p>In <b>Settings → Services you offer</b>, tick <b>Gas</b>, <b>Oil</b> and <b>Air conditioning</b> to match your work, and hide any record you do not use. Change it whenever you like.</p>
<p><b>Several forms at one visit</b> lets you tick <b>everything you are doing at that property today</b>. The customer and address are entered once and shared across the forms, and you get a separate PDF for each. <b>Boiler installation</b> ticks the commissioning checklist and the system cleanse record together. Tap <b>Start</b> to begin, or <b>Schedule in</b> to book the job in the calendar for later.</p>
<p>Work through the steps using <b>Next</b> and <b>Back</b>. Your work is saved as you go. If you leave part way through it is kept as a <b>draft</b> on the home screen, and you can open it again or delete it.</p>` },

  { t: 'Choosing a customer and property', k: 'customer name suggestions address postcode landlord tenant property billing',
    h: `<p>On the first step, start typing the customer’s name. Suggestions appear from your saved customers. Tap one to fill in their details.</p>
<p>If the customer has saved properties, tap the property the work is being done at. Otherwise type the address. Each address has its own <b>postcode box</b>, and you do not need to type commas between lines.</p>
<p>New names are saved to <b>Customers</b> automatically so you will not have to type them again.</p>` },

  { t: 'Gas rate calculator and tightness timer', k: 'gas rate meter reading m3 ft3 timer stopwatch start stop tightness test pressure',
    h: `<p><b>Gas rate calculator</b></p>
<ol><li>On the appliance step tap <b>Gas rate calculator</b>.</li>
<li>Choose <b>Metric (m³)</b> or <b>Imperial (ft³)</b>.</li>
<li>Tap <b>Start</b> when you are ready. You do not have to enter any readings first.</li>
<li>Tap <b>Stop</b> when the test is done. The time fills in by itself.</li>
<li>Type the first and second meter readings (metric), or time one revolution of the test dial (imperial).</li>
<li>Tap <b>Use</b> to put the result into the form.</li></ol>
<p>The CV value is saved for next time.</p>
<p><b>Gas tightness test</b> has its own timer. Enter the start pressure, start the timer, and the time and result fill in for you. You can also type them in.</p>` },

  { t: 'Tools', k: 'tools lpg fault code data plate analyser system volume calculator gas rate pipe sizing heat loss radiator tightness test volume report pdf hide',
    h: `<p>Tap <b>Tools</b> at the bottom for the calculators: gas rate, gas pipe sizing, tightness test volume (IGEM/UP/1B Edition 4) and room-by-room heat loss with radiator sizes.</p><p>For a boiler and a hob or fire on the same pipework, choose <b>Several appliances</b> in gas pipe sizing. Split the pipework into sections at each tee.</p><p>Natural gas or <b>LPG</b>: tap the one you need at the top. LPG results are a guide only.</p><p>There is also a <b>unit converter</b>, a <b>combi hot water check</b>, an <b>expansion vessel size</b> calculator and a <b>system water volume</b> calculator. <b>Fault codes</b> looks up a code by make and model, from the makers' own manuals and websites, and shows the manual and page it came from. Boiler cards show the fault codes for that boiler. <b>Read a data plate</b> reads the make, GC number and heat input from a photo.</p><p>On a gas safety record or service, tap <b>Read the data plate</b> under the GC number box to fill it in from a photo. Above the analyser boxes, <b>Fill in from the analyser</b> takes a photo of the printout or screen, a file shared from the analyser's phone app, or pasted text. Check what it read before you carry on. Boxes you have already filled are never changed.</p>
<ul><li>Tap the heart to pin a calculator to the top. The ones you use most move up.</li>
<li>Tick <b>Same property</b> and results carry from one calculator to the next.</li>
<li><b>Show workings out</b> explains each step of the sums.</li>
<li>From a customer’s card, tap <b>Tools and calculation report</b> to make a PDF of the results with their details on top. Tick which results go in.</li>
<li>Hide tools you do not use in <b>Settings → Screen and forms → Tools</b>.</li></ul>` },

  { t: 'Boiler installs: commissioning checklist, cleanse record and Gas Safe', k: 'install new boiler commissioning checklist benchmark cleanse inhibitor gas safe notification notify building regulations warranty registration skip kyle to finish off',
    h: `<p>Book a <b>Boiler installation</b> in the calendar, or book it from an accepted boiler quote. It opens the <b>Boiler commissioning checklist</b> and the <b>System cleanse record</b> together. The cleanse record fills in the boiler from the checklist. A job booked from a quote is invoiced from the quote, so these forms do not make a second invoice.</p>
<p><b>Filled the commissioning in somewhere else</b>, such as the boiler maker's website? Tap <b>Skip this form</b> on its first step. You can also switch the checklist off in <b>Settings → Services you offer</b>.</p>
<p><b>Combustion readings:</b> pick the boiler with <b>Pick model from list</b> on the boiler step. If it matches a card in <b>Tools → Boiler information</b>, the CO, CO2 and gas pressure boxes get an <b>(i)</b> button with the maker's figures and turn green or red, and the warnings use that boiler's limits. Other boilers get the general check printed in the manuals: CO under 350 ppm and a CO/CO2 ratio under 0.004.</p>
<p><b>Gas Safe notification:</b> on the last step the app asks if the work needs notifying to Gas Safe (and, for a new boiler, about registering the warranty). If yes, it appears on the Today screen under <b>To finish off</b>, due 30 days after the job, with the details ready to copy and a link to the Gas Safe website. Tick <b>Done</b> once you have notified it. The app cannot notify Gas Safe for you.</p>` },

  { t: 'Flue gas analyser readings', k: 'combustion analyser flue gas co co2 ratio results see below',
    h: `<p>If you used a combustion analyser, tick that you did and enter the readings in the <b>Flue gas analysis</b> section. On the PDF, the flue gas line in the operating checks then says <b>See results below (Combustion Analyser Readings)</b> and the readings are printed underneath.</p>` },

  { t: 'Photos and signatures', k: 'photo picture camera signature sign customer engineer',
    h: `<p>Where a step has a photo or signature box, tap it to add one. Signatures are drawn with your finger.</p>
<p>To save time you can save <b>your own signature</b> once, and it is added to future forms for you. Tick <b>Remember my signature</b> under the engineer signature box. After that, tap <b>Use my saved signature</b> if it is not added automatically. Untick it to remove the saved signature.</p>
<p>Photos and signatures are kept on your phone. They are included when you make a backup.</p>` },

  { t: 'Making the PDF and sending it', k: 'pdf certificate share email whatsapp download view open complete issue computer mac windows outlook edit documents',
    h: `<p>On the last step, check the details and tap <b>Create documents</b> to make the PDFs. Any missing required answers are highlighted so you can go back and fix them.</p>
<p>Once it is made you can <b>view</b> it, then <b>share</b> or send it using your phone’s normal share options (email, WhatsApp, save to Files and so on).</p>
<p>Each form in a visit gets its own PDF. Completed records are listed under the customer. Open one and the button says <b>Open documents</b>, because they are already made. Tap <b>Edit</b> next to <b>Open</b> to go back in and change a finished record, then make the PDF again.</p>
<p><b>On a computer:</b> sharing saves the PDF and shows a short box of steps: open your email (it opens in a new tab), then drag the PDF in from your Downloads folder. Set your default email program in your computer’s settings if the wrong one opens.</p>` },

  { t: 'Boiler quotes', k: 'quote quotation any job bathroom radiator boiler proposal chase accepted declined price extras labour warranty',
    h: `<p><b>Quotes for other work:</b> tap <b>+ New Quote (any job)</b> for a bathroom, radiators, repairs or anything else. Give the job a title and what is included (or pick <b>Start from a previous job</b> to bring in the title, what is included, items and prices from an earlier quote), then add items from your price list or your own items, and labour. You get a quotation PDF with your logo, and the Accepted / Declined and chase reminders work the same way. You can hide this button in Settings.</p>
<p>For a boiler, tap <b>+ New Boiler Quote</b> on the home screen, pick the customer, then work through the steps: the boiler and flue, extras and labour. The app works out the VAT and makes a three-page proposal PDF with your logo, the price up front, what is included, what happens next and a place for the customer to sign.</p>
<ul><li>Pick boilers and extras from your <b>Price list</b>. The manufacturer warranty fills in from the boiler you pick.</li>
<li>Type an item and price that is not on the list and tick <b>Commit to price list</b> to save it for next time.</li>
<li>Choose <b>Normal</b> or <b>Large</b> text at the bottom of the extras step for older customers.</li></ul>
<p>A finished quote shows <b>Not sent yet</b> until you email or share it from the app, or open it and tap <b>Mark as sent</b>. Then it shows <b>Awaiting reply</b>. The Dashboard counts the two separately, as <b>Not sent yet</b> and <b>Waiting for an answer</b>. Tick <b>Accepted</b> or <b>Declined</b> when you hear. After 14 days with no answer it turns red as <b>Chase up</b>, the home screen tells you, and <b>Chase by email</b> and <b>Chase by text</b> open a ready-written message. These buttons are at the top of the screen when you open a quote that has been sent. Change that wording in <b>Settings → Messages → Quote chasing</b>.</p>` },

  { t: 'Price list', k: 'price list cost mark-up markup boiler make model brand category tabs warranty add',
    h: `<p>Find it in <b>Settings → Prices → Price list</b>. Items are in categories (Boiler, Flue, Labour, Copper and pipe, Fittings, Controls and more). Tap a category to open it and see its items. Labour has no make or model: give each rate a name such as Hourly rate or Day rate and say what it is charged per, then on a quote enter how many hours or days. Open any item to fill in <b>Supplier details</b>: where the price came from and where to order it. Customers never see it. Tap <b>+ New category</b> to add your own, such as Baths, Toilets or Taps, then add items to it, shown as tabs in one row. Swipe along and tap one.</p>
<ul><li>Give each item your <b>cost</b> and a <b>mark-up %</b>. Set one standard mark-up, one per category, or one per item, and the sale price works itself out. You can also type a fixed price.</li>
<li>On the <b>Boiler</b> tab you see the makes first. Tap a make to see its models. Use <b>+ Add a boiler</b> or <b>+ Add a make</b> to add your own.</li>
<li>Boilers can carry a warranty length, which fills in on the quote.</li></ul>` },

  { t: 'Warning notices', k: 'warning notice immediately dangerous at risk defect unsafe appliance capped off',
    h: `<p>If you record a defect that needs a warning notice, the record shows <b>Warning notice required</b>. Tap <b>Fill in the warning notice</b> on the record to complete it. It makes its own PDF, separate from the certificate.</p>` },

  { t: 'Annual check reminders', k: 'reminder due annual renewal gas safety service text whatsapp email overdue booked chase landlord',
    h: `<p>Gas safety checks, boiler services and Legionella assessments are all tracked yearly. The app keeps track for you.</p>
<ol><li>Tap <b>Calendar</b> on the bottom bar, then <b>Due</b>. The number shows how many are coming up. (If you have switched the calendar off, it is the <b>Annual checks due</b> button on the Services screen.)</li>
<li>Each customer shows when their check is due (or how many days overdue).</li>
<li>Tap <b>Text</b>, <b>WhatsApp</b> or <b>Email</b>. Your phone opens a message that is already written, using their number or email. Check it, then press send. Nothing is ever sent without you.</li>
<li>When they reply, tap <b>Booked in</b> or <b>Not needed</b> to take them off the list. Tap <b>Stop for this property</b> if they should never be reminded.</li></ol>
<p><b>Automatic emails:</b> in <b>Settings → Customer messages</b>, under <b>Annual check reminders</b>, set <b>Send reminders automatically by email</b> to On. Customers who have an email address saved are emailed about 8 weeks before the check is due, and again 2 weeks before, from reminders@ombgas.com with your business name on it. Their replies come to the email address in your Settings. Tap <b>Send me a sample reminder</b> to see exactly what they get. Customers marked <b>Booked in</b>, <b>Not needed</b> or <b>Stop</b> are skipped, and so is anyone you tick <b>Never send reminder emails</b> for on their customer page. Every email has an unsubscribe link. You need to be signed in for this to run.</p>
<p>The list uses the “next check due” date on your completed gas safety, boiler service and Legionella records. In <b>Settings → Customer messages</b> you can change the wording of the message and how many weeks early they show. Which ones you have reminded is kept on this phone.</p>` },

  { t: 'Customers', k: 'customer list search favourite heart previous jobs add edit delete navigate tabs map directions',
    h: `<p>Customer names get a capital letter on each word for you (jane smith becomes Jane Smith). The <b>Customers</b> tab lists everyone you have worked for.</p>
<ul><li>Use the search box to find a name, phone number, email, address, invoice number or certificate number.</li>
<li>Sort by <b>A–Z</b>, <b>Most used</b> or <b>♥ Favourites</b>.</li>
<li>Tap <b>+ Customer</b> to add one.</li></ul>
<p>Tap a customer to open their card. The buttons at the top <b>Call</b>, <b>Text</b>, <b>Navigate</b> (choose which property if they have more than one) or start a <b>New job</b>. Choose Google Maps, Apple Maps or Waze in Settings → Screen and forms → Navigation.</p>
<p>Below are three tabs:</p>
<ul><li><b>Customer:</b> their name, phone, email, billing address and property addresses. Start forms or tools for them from here.</li>
<li><b>Appliances:</b> the appliances recorded at their properties.</li>
<li><b>Previous jobs:</b> their upcoming appointments, saved reports, and every job you have done for them. Tap <b>Service history report</b> to email or save a PDF of the finished jobs at one property, or all their properties in one. Drafts and quotes are left out.</li></ul>
<p>Deleting a customer does not delete their past records.</p>` },

  { t: 'Other jobs and the timer', k: 'other job timer clock time tap leak quick on the spot stopped me',
    h: `<p>Asked to do something on the spot? On <b>Today</b> tap <b>New</b>, then <b>Other job</b>. The timer starts. Type what it is and who it is for, now or later; it is kept as you type.</p>
<p>The <b>Timer running</b> box at the top of Today has <b>Stop the timer</b>. Stopping marks the job done and keeps the time, which also counts on your Dashboard. Then tap <b>Invoice this job</b>. Started by mistake? Open it, tap <b>More</b>, then delete it.</p>` },
  { t: 'Time off, working days and longer jobs', k: 'holiday leave day off half morning afternoon bank holiday weekend working hours multi day two days boiler install',
    h: `<p><b>Time off:</b> tap <b>Time off</b> at the bottom of the calendar (or Settings → Calendar). Choose the first day, the last day if it is more than one, and all day, morning or afternoon. It shows on the calendar, and you are asked before booking over it.</p>
<p><b>Working days:</b> in <b>Settings → Calendar</b> tick the days you work, set when your day starts and finishes, and choose which bank holidays apply to you. You are asked before booking outside them. Hours are only checked once you set a finish time.</p>
<p><b>Jobs over more than one day:</b> under <b>How long</b> choose 2 days or more. The app books one all-day appointment for each day you work, skipping your time off. Changes to the customer, address, job or notes apply to every day. Move the first day and you are asked whether to move the rest. Open any day after the first to add another day. Under <b>More</b> you can delete one day or all of them.</p>` },
  { t: 'Calendar and appointments', k: 'calendar diary appointment booking schedule today schedule in export ics sync other job',
    h: `<p>The calendar keeps your appointments in the app. Today’s appointments sit on the Services screen under the service buttons, and the <b>Calendar</b> tab on the bottom bar has the Today, Week and Month views.</p>
<p><b>Book a job in:</b></p>
<ol><li>Tap a job type (for example Gas Safety Record), then tap <b>Schedule in</b> under Start. Or tap <b>+ Schedule an appointment</b> on the home screen, or <b>+ Appointment</b> inside the calendar.</li>
<li>Tick the job or jobs. <b>Other job</b> opens a box to type what it is, with quick buttons for jobs you have saved.</li>
<li>Set the date, start time and how long.</li>
<li>Pick a customer to fill in their details. The address of the job is a list of their saved addresses, with <b>+ Add a new address</b> at the bottom.</li>
<li>Tap <b>Add to calendar</b>.</li></ol>
<p><b>Using the calendar:</b> tap <b>Calendar</b> on the bottom bar for the <b>Today</b> view (today’s appointments and the week ahead), the <b>Week</b> view and the <b>Month</b> view. Tap a day on the month to see it. Tap an appointment to edit it, at the top tap <b>Text: I’m on my way</b> to open a ready-written text to the customer (you press send; it only shows when the customer has a mobile number), or <b>Navigate to</b> to open the address in maps, <b>Start the forms for this job</b> (the customer and address are filled in), <b>Mark as done</b>, add it to your phone’s calendar or delete it. It warns you if two appointments clash.</p>
<p><b>Settings → Calendar:</b> switch the whole calendar <b>On</b> or <b>Off</b> (off removes it from the app and keeps your saved appointments), choose which view the calendar opens on (today, week or month), show or hide it on the home screen, set your usual appointment length, change the wording of the on my way text, add or remove your <b>Other jobs</b> list (bathroom install, radiator install and so on), <b>import</b> appointments from another calendar (an .ics file: in Google Calendar use Settings → Import &amp; export → Export and unzip it; in Apple Calendar on a Mac use File → Export), and export every appointment as an <b>.ics</b> file (Google, Apple or Outlook calendar) or a spreadsheet.</p>
<p>Appointments sync between every device you are signed in on. If one is missing, open the calendar and tap <b>Sync now</b>.</p>
<p><b>Today, Week and Month:</b> use the buttons at the top of the calendar. The week view lists each day with an <b>+ Add</b> button. To move an appointment, open it and change the date or time, then <b>Save changes</b>.</p>
<p><b>Telling the customer:</b> when you book an appointment, or change its date or time, the app asks whether to send the customer a ready-written text or email. Nothing goes until you press send. Choose <b>Not now</b> and the appointment shows <b>Customer not told</b> with a button to send it later. On a laptop the text is copied for you to paste.</p>
<p><b>Plan my day:</b> any day from today with two or more jobs has a <b>Plan my day</b> button. It puts the jobs in order by distance from your start postcode, allows for the drive between them, and shows you the new times before anything changes.</p>
<p><b>Remind customers:</b> tomorrow’s appointments show under <b>Tomorrow: remind customers</b> with <b>Text</b> and <b>Email</b> buttons. Your messaging app opens with the message ready and you tap send. Tap <b>Text next customer</b> to open each customer’s message in turn: send it, come back, and tap again. Change the wording or switch it off in Settings → Calendar.</p>
<p><b>Annual checks:</b> the <b>Due</b> button next to Today, Week and Month lists them. On each due check, <b>Book it in</b> opens a booking for that customer, address and job. Saving it marks the check as booked in.</p>` },

  { t: 'Receipts, ledger and your accountant', k: 'money expense receipt photo spend cost ledger accountant send export spreadsheet tax year vat materials fuel tools',
    h: `<p>Tap <b>Money</b> on the bottom bar.</p>
<p><b>Add a receipt:</b> tap <b>Expenses</b>, then <b>+ Add receipt</b>. Take a photo and the app tries to fill in the total, date, shop and how you paid. <b>Check them against the receipt</b>, type anything it missed, tap what it was, then <b>Save receipt</b>. The photo is read on your phone; it needs a signal the first time. You can pick a <b>Customer</b>, then one of their jobs. Tap <b>+ Add type</b> to make your own, such as Parking; remove them in Settings → Invoices and bank details. It works with no signal. You can add the shop, how you paid and which job it was for.</p>
<p><b>Ledger:</b> income, expenses and profit, by month or by tax year, with a running total. Tap <b>Income</b> or <b>Expenses</b> to see just one side. Income comes from payments recorded on your invoices, so mark invoices paid to keep it right. Use <b>+ Add income</b> only for money that is not on an invoice. Profit is income less expenses recorded in the app, before tax.</p>
<p><b>Print:</b> tap <b>Accountant</b>, then <b>Print for accountant</b>. Pick the dates, tick <b>Summary</b> (income, expenses and profit), <b>Invoices</b>, <b>Expenses list</b> and <b>Receipt photos</b> (any mix), tap <b>Make the printout</b>. You get one PDF, then tap <b>Print</b>, <b>Email PDF</b> or <b>Download PDF</b>.</p>
<p><b>Send to accountant:</b> on the <b>Accountant</b> tab, pick the dates, tap <b>Make the files</b>, then <b>Send them</b>. You get a spreadsheet of income and expenses, and your receipt photos in one PDF with matching numbers. On a laptop, the files download and you attach them to the email.</p>` },

  { t: 'Invoices', k: 'invoice create new bill price line item vat discount sent paid due no invoice needed overdue reminder',
    h: `<p>Tap <b>Money</b> on the bottom bar, then <b>Invoices</b> or <b>Quotes</b> at the top. The Quotes tab lists every quote you have made, shows how much is waiting for an answer, and lets you start a new one.</p>
<p>When a record is complete it shows <b>Requires invoice</b> until you deal with it. Jobs from the last 90 days that still need an invoice are listed on the <b>Today</b> screen under <b>Needs an invoice</b>, and on the Invoices tab under the <b>No invoice</b> filter.</p>
<p>The filters on the Invoices tab are <b>All</b>, <b>Paid</b>, <b>Unpaid</b>, <b>Overdue</b>, <b>No invoice</b> and <b>Not required</b>. Under <b>No invoice</b>, tap a job to make its invoice, or tap <b>Not required</b> if you are not charging for it. <b>Not required</b> lists those jobs, and you can still open one and add an invoice. The <b>Dashboard</b> shows how many of each under <b>Jobs with no invoice</b>.</p>
<ol><li>On the last screen of a finished visit tap <b>Create invoice</b>, or start one from the <b>Invoices</b> tab.</li>
<li>Start typing the client name and tap a saved customer to fill in their details. Tap one of their saved properties for the address, or type a new one. Prices from Settings are filled in for you.</li>
<li>Tap <b>+ Add a line</b> for parts, call-out or extras. The cursor jumps to the new line. Or tap <b>+ Add from my price list</b>, search, and tap an item to add it at its sale price.</li>
<li>Set the VAT rate (use 0 for no VAT). Enter prices excluding VAT.</li>
<li>Tap <b>View invoice (PDF)</b> to check it, then send it. Tap <b>Email / share invoice with the ...</b> to send the invoice and the certificate or record together, or <b>Email / share invoice only</b>.</li></ol>
<p>The <b>Paid</b> tick is at the top of the invoice, under the View invoice button. Tap <b>Mark invoice as sent</b> when you send it. If a job does not need an invoice, tap <b>Invoice not required</b> and the reminder goes away.</p>` },

  { t: 'Overdue invoices and payment reminders', k: 'overdue unpaid late payment reminder chase snooze invoice email',
    h: `<p>The day after an invoice passes its payment terms, the home screen asks if you want to send a payment reminder.</p>
<ul><li><b>Yes:</b> your email opens with a reminder written and the invoice attached. Check it and press send. Nothing is sent without you.</li>
<li><b>No:</b> it asks if the invoice has been paid, or to ask again in 7 days.</li></ul>
<p>Any unpaid invoice also has a <b>Send payment reminder</b> button. On the <b>Invoices</b> tab, tap <b>Overdue</b> to see only the late ones (it appears once something is overdue). Change the wording, or turn the prompt off, in <b>Settings → Messages → Overdue invoice reminders</b>.</p>` },

  { t: 'Invoices for accountants and statements', k: 'accountant statement vat quarter print bulk export period report',
    h: `<p>Tap <b>Money</b>, then <b>Accountant</b>, then <b>Invoice print options (VAT quarter)</b>. Choose the period (for example a VAT quarter), what to include and the layout, then tap <b>Create PDF</b>.</p>` },

  { t: 'Backing up your data', k: 'backup restore password export import monthly reminder lost phone cloud drive',
    h: `<p>Your records live on your phone and are also saved to your account, but keep a backup file too. The app reminds you once a month.</p>
<ol><li>Go to <b>Settings → Backup</b>.</li>
<li>Tap <b>Back up everything</b>.</li>
<li>Choose a password if you want the file protected. <b>Keep the password safe: it cannot be recovered.</b></li>
<li>Save or share the file somewhere safe, such as your email, OneDrive or Google Drive.</li></ol>
<p>The backup holds your customers, records, invoices, appointments and photos. Bank details and your sync token are <b>not</b> included.</p>
<p>To restore, tap <b>Restore from a backup</b> in the same place and choose your backup file. Enter the password if you set one.</p>` },

  { t: 'Updating the app', k: 'update version old new latest refresh not updating reload cache',
    h: `<p>The app updates itself when it can, but you can force it:</p>
<ol><li>Go to <b>Settings</b>. The <b>App version</b> box is at the top of the page.</li>
<li>Tap <b>Update app now</b>.</li></ol>
<p>It shows the version on your phone and the newest version online. Your records, customers and photos are not touched.</p>
<p>If you were told a new version is out and the number has not changed, wait a few minutes and try again. Update every device you use so they all match.</p>` },

  { t: 'Working without signal and syncing', k: 'offline signal sync cloud dot not synced account login devices desktop phone calendar',
    h: `<p>The app works with no signal. Everything is saved on your phone first.</p>
<p>When you are signed in and online, changes are also saved to your account, and shared with every other device you are signed in on, such as a phone and a computer. That includes customers, records, invoices and calendar appointments. A record shows <b>not synced</b> until that has happened. The small dot at the top right shows the sync status.</p>
<p>It syncs when you open the app and when you save. To sync straight away tap <b>Sync now</b> in <b>Settings → Account and subscription</b> or on the calendar. Make sure every device is on the newest version.</p>
<p>Before changing phone, make a backup so nothing is lost.</p>` },

  { t: 'Your subscription', k: 'subscribe subscription trial free price pay card cancel billing manage stripe £15',
    h: `<p>New accounts start with a <b>14-day free trial</b>. After that the app is £15 a month.</p>
<ul><li>Go to <b>Settings → Account and subscription</b> and tap <b>Subscribe</b> (or <b>Manage subscription</b> once subscribed) to add or change your card or to cancel.</li>
<li>If a subscription ends, you can still view, download and export your records, but you cannot create or change them, or use the Tools, until you subscribe again.</li></ul>` },

  { t: 'Change your email or password, or delete your account', k: 'change email password delete account close remove data erase',
    h: `<ul><li>Go to <b>Settings → Account and subscription</b> and look under <b>Sign-in and account</b>. You need a signal.</li>
<li>A new email only takes over once you tap the link we send.</li>
<li><b>Delete my account</b> erases everything and cannot be undone. Download a backup first. Cancel a paid subscription before you delete.</li></ul>` },

  { t: 'Something is not working', k: 'problem error fix help stuck confirmation email junk spam contact support',
    h: `<ul><li><b>Old version showing:</b> go to <b>Settings</b> and tap <b>Update app now</b> at the top.</li>
<li><b>Confirmation email did not arrive:</b> check your junk or spam folder, then use the resend button on the sign-up screen.</li>
<li><b>A button looks greyed out:</b> a required answer on that step is missing. Look for the highlighted box.</li>
<li><b>Wrong details on a PDF:</b> fix them in Settings or the record, then tap <b>Re-create documents</b> on the last step.</li></ul>
<p>Still stuck, or got an idea? Go to <b>Settings → Help, what’s new, feedback</b> and tap <b>Send feedback</b> (or use the button at the bottom of this guide). You can also email <b>support@ombgas.com</b>.</p>` }
];

const helpMatch = (x, q) => !q || (x.t + ' ' + x.k + ' ' + x.h.replace(/<[^>]+>/g, ' ')).toLowerCase().includes(q);
function helpListHtml(q) {
  q = String(q || '').trim().toLowerCase();
  const hits = HELP.filter(x => helpMatch(x, q));
  if (!hits.length) return '<div class="empty">Nothing found. Try a shorter word, for example “invoice” or “backup”.</div>';
  return hits.map(x => `<details class="hlp"${q && hits.length <= 3 ? ' open' : ''}><summary>${x.t}</summary><div class="hlpb">${x.h}</div></details>`).join('');
}
