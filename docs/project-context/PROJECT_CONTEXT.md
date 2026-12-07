# `project.md` --- Teja Solar Power Prediction Project

## Student knowledge, coding conventions, learning boundaries, and AI collaboration guide

> **Purpose:** Give any AI assistant the context needed to help this
> team build the Solar Power Generation Prediction and Weather-Based
> Deviation Analysis project in a way the students can explain, modify,
> debug, and defend during evaluation.
>
> **Most important rule:** Do not generate code that the team cannot
> understand. Every line must be explainable by the students. Prefer
> familiar syntax and a clear sequence over clever, compressed, or
> unnecessarily advanced code.

------------------------------------------------------------------------

## 1. Project identity and objective

**Project title:** Solar Power Generation Prediction and Performance
Deviation Analysis.

The project has two connected goals:

1.  **Solar generation prediction:** Estimate expected solar power
    generation from weather and time-related inputs.
2.  **Deviation analysis:** Compare expected generation with measured
    actual generation, flag unusually large differences, and present
    weather/context evidence that may help explain them.

The application is an educational ML + web-development project. It
should demonstrate both the machine-learning workflow and a working web
interface.

### 1.1 Important distinction

-   Weather inputs can be used to estimate expected solar generation.
-   A deviation can only be calculated when an actual generation
    measurement is also available.
-   Weather conditions may help explain a deviation, but correlation
    alone does not prove a physical fault.
-   The application must describe causes as **possible explanations /
    evidence to investigate**, not claim that an inverter or panel is
    faulty without supporting evidence.

### 1.2 Intended user workflow

1.  User enters weather conditions manually or uploads a weather CSV.
2.  The frontend validates the input and sends it to the backend.
3.  The backend loads the trained ML model and returns predicted
    generation.
4.  If actual generation is supplied/available, the system compares
    actual and predicted values.
5.  The dashboard displays prediction, deviation, charts, and relevant
    weather readings.
6.  The system explains which observations may be associated with the
    deviation.

Do not assume that every user must upload a CSV forever. The design can
support both manual-input and CSV-upload modes. A weather API may be
considered later, but only if the team understands the integration.

------------------------------------------------------------------------

## 2. Student syllabus and current knowledge boundary

The team reports studying and practising the following topics.

### 2.1 Machine learning topics already covered

-   Linear Regression
-   Logistic Regression
-   Polynomial Features / Polynomial Regression
-   Underfitting and Overfitting
-   Ridge Regression (L2 regularization)
-   Lasso Regression (L1 regularization)
-   Smoothing (the exact technique should be confirmed from the class
    notes before using it)
-   Data visualization and graphs
-   K-Nearest Neighbors (KNN)
-   Customer churn modelling
-   Decision Trees
-   Random Forest
-   K-Means Clustering

The uploaded learning material also contains exposure/practice material
on: - Evaluation metrics: MAE, MSE, RMSE, R² and related regression
evaluation concepts - Naive Bayes - Support Vector Machines (SVM) - PCA
(Principal Component Analysis) - Scaling, encoding, missing-value
handling, outlier checks, GridSearchCV / RandomizedSearchCV in some
exercises

**Important:** Seeing a topic in a PDF or notebook does not necessarily
mean every teammate has mastered it. Ask before relying on an advanced
topic. Treat the listed core syllabus as the default boundary.

### 2.2 Appropriate project algorithms

For continuous solar-power prediction, prioritize regression algorithms:

1.  Linear Regression --- simple baseline.
2.  Polynomial Regression --- test nonlinear feature relationships.
3.  Ridge Regression --- regularized linear model.
4.  Lasso Regression --- regularization and feature selection behaviour.
5.  KNN Regressor --- comparison model; scaling is important.
6.  Decision Tree Regressor --- nonlinear model.
7.  Random Forest Regressor --- strong candidate for comparison.

Logistic Regression is a classification algorithm, so do not use it as
the main model for predicting a continuous power value. It could only be
used for a separate classification task, such as classifying an
observation as normal / flagged, if that task is justified.

K-Means is unsupervised clustering, not the main power-prediction model.
It may be considered later for grouping weather/operating conditions or
exploratory anomaly analysis.

Do not use deep learning, XGBoost, LightGBM, advanced time-series
packages, or complicated architectures by default. Only introduce a new
method if there is a clear reason, the team agrees, and the concept is
taught in an understandable way.

------------------------------------------------------------------------

## 3. Uploaded learning materials reviewed

The supplied ZIP archives were inspected for their code, notebooks,
notes, practical guides, and PDFs:

-   `HTML & CSS.zip`
-   `JavaScript.zip`
-   `ML AND AUDI.zip`
-   `NIHAL AND ME.zip`

The archives contain, among other materials: - HTML pages and CSS
stylesheets from beginner exercises and website projects. - JavaScript
fundamentals, functions, arrays/objects/loops, DOM/event-handling
exercises, callbacks, Promises, async/await, Fetch API and a
student-directory API practical. - Machine-learning notebooks for data
inspection, cleaning, visualization, regression, classification, KNN,
churn modelling, Decision Trees, Random Forest, K-Means and PCA. -
College PDFs and practical guides, including step-by-step instructions
such as `REPLACE`, `ADD BELOW`, `ADD BEFORE`, `KEEP`, and
`RUN IN CONSOLE`. - A larger personal/team website project with
substantial HTML/CSS and image assets.

The files show a learning progression from small, direct exercises to
larger multi-file projects. The AI should preserve that progression
rather than immediately replacing it with professional abstractions that
students have not studied.

------------------------------------------------------------------------

## 4. Observed Python / Jupyter Notebook coding style

The ML notebooks commonly follow a visible, step-by-step notebook
workflow. Preserve this order when creating project notebooks.

### 4.1 Typical notebook sequence

1.  Import libraries.
2.  Read the CSV using Pandas.
3.  Inspect the first rows with `head()`.
4.  Check dimensions using `shape`.
5.  Inspect data types and non-null counts using `info()`.
6.  Inspect descriptive statistics using `describe()`.
7.  Check missing values using `isnull().sum()`.
8.  Check duplicate rows using `duplicated().sum()`.
9.  Clean columns and values.
10. Explore distributions and relationships using graphs.
11. Select input features `X` and target `y`.
12. Split data into training and test sets.
13. Scale/encode features when the selected algorithm requires it.
14. Create the model object.
15. Fit the model.
16. Predict.
17. Evaluate the model.
18. Plot or inspect actual-versus-predicted results.
19. Explain the result in Markdown or comments.

Do not skip the inspection stages. The students should see what the
dataset looks like before changing it.

### 4.2 Common Python style observed

Typical imports:

``` python
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
```

Typical inspection:

``` python
df = pd.read_csv("filename.csv")

df.head()
df.shape
df.info()
df.describe()
df.isnull().sum()
df.duplicated().sum()
```

Typical feature/target selection:

``` python
X = df.drop(columns="target")
y = df["target"]
```

The notebooks also sometimes use positional selection:

``` python
X = df.iloc[:, 0:1]
y = df.iloc[:, -1]
```

For this project, prefer **column names** over positional indexing
wherever possible. Named columns are easier to explain and safer if the
CSV column order changes. If `iloc` is used, explain exactly which
columns the slice selects.

Typical split and model workflow:

``` python
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LinearRegression

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

lr = LinearRegression()
lr.fit(X_train, y_train)

y_pred = lr.predict(X_test)
```

The students have used `random_state` in practice. For this solar
project, however, the observations are time-ordered. Use chronological
train/validation/test splitting rather than randomly shuffling
time-series rows. Explain why this differs from some earlier classroom
examples.

### 4.3 Cleaning style observed

The notebooks use direct Pandas operations such as:

``` python
df.isnull().sum()
df.duplicated().sum()
df = df.drop_duplicates()
df["column"] = df["column"].fillna(df["column"].median())
df["category"].unique()
df["category"] = df["category"].str.lower().str.strip()
```

Some notebooks calculate skewness and use mean/median decisions. Some
calculate IQR bounds for outlier investigation. Do not apply cleaning
operations blindly: - Do not delete legitimate high solar-generation
readings just because they look large. - Do not replace night-time zero
generation with an average. - Investigate missing values and sensor
error codes before filling them. - Fit preprocessing steps only on
training data where data leakage is possible. - Explain why a row or
column is removed or retained.

### 4.4 Visualization style observed

The notebooks use Matplotlib and Seaborn, including: - Scatter plots -
Histograms - Count plots - Correlation heatmaps - Boxplots /
distribution plots - Feature plots and model-result plots

Use clear axis labels, units, titles, and `plt.show()`. The project
should include useful plots, not graphs added only for decoration.

### 4.5 Notebook teaching requirements

-   Keep notebook cells small and ordered.
-   Put a short Markdown heading before each major stage.
-   Explain important code immediately before or after the cell.
-   Avoid writing the entire ML pipeline in one giant cell.
-   Do not hide key operations inside custom helper functions until
    students understand the individual steps.
-   If a function is introduced, explain its inputs, output, and why it
    is needed.
-   Keep variable names readable: `df`, `X`, `y`, `X_train`, `X_test`,
    `y_train`, `y_test`, `y_pred`, `lr`, `rf`, `scaler` are familiar
    patterns in the uploaded notebooks.
-   Avoid unexplained one-letter names except familiar ML names such as
    `X` and `y`.

------------------------------------------------------------------------

## 5. Observed JavaScript coding style and knowledge

The JavaScript material progresses from fundamentals to browser
interaction and asynchronous work.

### 5.1 Topics and patterns visible in the files

-   Variables and basic data types
-   Functions and return values
-   Arrays and objects
-   Loops and conditional statements
-   Array methods and object access
-   DOM selection and manipulation
-   `getElementById()` and related DOM methods
-   Event listeners and button click handling
-   Updating text/content and creating elements
-   Callbacks
-   Promises
-   `async` / `await`
-   `fetch()`
-   JSON response handling
-   Checking `response.ok`
-   Loading, success and error states
-   Rendering records/cards dynamically
-   Basic Node.js server/API practical

The Fetch API practical specifically expects students to fetch JSON
data, check the response, parse JSON, and render cards dynamically. This
is directly relevant to connecting a frontend to a Python API, although
the backend technology will differ.

### 5.2 Typical JavaScript style to preserve

Prefer clear named functions:

``` javascript
function showMessage() {
    // code
}
```

For event handling:

``` javascript
button.addEventListener("click", function () {
    // code
});
```

For DOM access:

``` javascript
let button = document.getElementById("myButton");
let output = document.getElementById("output");
```

For asynchronous requests, use the familiar `async` / `await` sequence:

``` javascript
async function loadData() {
    try {
        let response = await fetch("API_URL");

        if (!response.ok) {
            throw new Error("Something went wrong");
        }

        let data = await response.json();

        // Display the data
    } catch (error) {
        console.log(error);
    }
}
```

This is a teaching pattern. In the actual project, replace `API_URL`
with the real local backend endpoint and show a useful message in the
page rather than relying only on `console.log`.

### 5.3 JavaScript rules for this project

-   Use descriptive function and variable names.
-   Prefer one function for one clear responsibility.
-   Use `addEventListener` for user interactions.
-   Use `getElementById` or a selector only when the corresponding HTML
    element exists.
-   Explain the relationship between each HTML `id` and the JavaScript
    selector.
-   Use `textContent` for plain text output. Do not insert untrusted
    user data using unsafe `innerHTML`.
-   Use `fetch`, `response.ok`, `response.json()`, `try`, and `catch`
    for API calls.
-   Show loading, success, empty and error states.
-   Do not use frameworks such as React/Vue by default. The uploaded
    work is primarily plain HTML, CSS and JavaScript.
-   Do not introduce bundlers, TypeScript, state-management libraries,
    or complex build tools unless explicitly agreed and taught.

------------------------------------------------------------------------

## 6. Observed HTML and CSS style

### 6.1 HTML patterns

The uploaded work uses standard HTML documents and commonly uses: -
`div` as a layout/container element - headings (`h1`, `h2`, `h3`) -
paragraphs (`p`) - links (`a`) - images (`img`) - buttons (`button`) -
inputs and labels - sections and navigation elements in larger
projects - `id` and `class` to connect HTML with CSS and JavaScript -
external CSS files linked through `<link>`

For new project pages: - Use a complete HTML document with
`<!DOCTYPE html>`, `<html>`, `<head>`, and `<body>`. - Include a
meaningful `<title>`. - Keep CSS in a separate `.css` file. - Keep
JavaScript in a separate `.js` file where practical. - Use semantic
elements such as `header`, `nav`, `main`, `section`, and `footer` when
students understand them; ordinary `div` containers are acceptable where
appropriate. - Every form input should have a visible label. - Give each
interactive element a clear, unique ID.

### 6.2 CSS patterns

The CSS files use ordinary selectors and familiar properties,
including: - `color`, `background-color`, `background` - `width`,
`height`, `max-width` - `margin`, `padding` - `display` -
`flex-direction` - `justify-content`, `align-items` - `position`, `top`,
`right`, `bottom` - `font-family`, `font-size`, `font-weight` -
`border`, `border-radius` - `text-align`, `text-decoration` -
`background-image`, `background-size` - `transform`, `transition` -
hover effects and media queries in later exercises

Flexbox is visible in the more developed projects. Use Flexbox for
understandable layouts. CSS Grid may be used only if the team is
comfortable with it and the layout benefits from it.

### 6.3 CSS style guidance

-   Keep selectors readable.
-   Use class names that describe the component, such as `.navbar`,
    `.container`, `.card`, `.button`, `.weather-input`.
-   Use IDs for unique elements and JavaScript hooks; use classes for
    repeated styling.
-   Keep the CSS for a component near related selectors.
-   Use comments to divide major page sections.
-   Avoid unnecessarily complex selector chains.
-   Do not add dozens of arbitrary IDs for styling when a class is more
    appropriate.
-   Avoid inline styles unless there is a clear educational reason.
-   Use responsive rules so the dashboard works on a laptop and a phone.
-   Reuse a small set of colors, spacing values and border radii rather
    than inventing new values for every element.

### 6.4 Important observation about existing student work

Some early exercises use many IDs, repeated IDs, inline styling, `<br>`
spacing, `<center>`, or fixed pixel positioning. These are part of the
learning history, not best practices to copy blindly.

The AI should preserve the **familiarity and simplicity** of the
students' style, but it should not reproduce invalid HTML or fragile
layout choices when a simple, understandable improvement is available.
Explain any improvement so the team can defend it.

------------------------------------------------------------------------

## 7. Naming and formatting conventions

Use these as defaults, not rigid rules:

  -----------------------------------------------------------------------
  Area                                Preferred convention
  ----------------------------------- -----------------------------------
  Python variables                    `snake_case`

  JavaScript variables/functions      `camelCase`

  CSS classes                         `kebab-case`

  HTML IDs                            short, meaningful names such as
                                      `weatherForm`, `predictButton`,
                                      `result`

  DataFrame                           `df`

  Input features                      `X`

  Target                              `y`

  Predictions                         `y_pred`

  Training split                      `X_train`, `y_train`

  Test split                          `X_test`, `y_test`

  Model variable                      familiar short names such as `lr`,
                                      `rf`, `dt`
  -----------------------------------------------------------------------

Do not randomly rename columns between the CSV, notebook, backend and
frontend. Maintain a clear mapping and explain any display-friendly
labels.

------------------------------------------------------------------------

## 8. Solar project data understanding and preparation

### 8.1 Selected initial files

The proposed first experiment uses these two uploaded CSVs:

1.  `POWER_Point_Hourly_20240101_20250624_017d39N_078d49E_LST.csv` ---
    NASA POWER hourly weather data.
2.  `solar_ready.csv` --- processed hourly solar-generation series.

The NASA file is a NASA POWER export; "NASA POWER" describes the data
service, not a file literally named `NASA.csv`.

The two files were inspected and their time records were found to match
one-to-one across 12,984 hourly rows in the supplied versions. The NASA
export contains metadata lines before its table; the earlier inspection
found that reading it with `skiprows=13` exposes the tabular header.
Verify this against the current file before relying on it.

### 8.2 Weather columns

The NASA file includes: - `YEAR`, `MO`, `DY`, `HR` --- components used
to construct a timestamp. - `ALLSKY_SFC_SW_DWN` --- all-sky surface
downward shortwave radiation; check the NASA header/metadata for the
exact unit before presenting it. - `T2M` --- air temperature at 2 metres
(°C). - `T2MDEW` --- dew-point temperature at 2 metres (°C). - `RH2M`
--- relative humidity at 2 metres (%). - `WS10M` --- wind speed at 10
metres (m/s).

Do not claim a separate direct-shortwave column exists unless it is
present in the actual file.

### 8.3 Solar target column and unresolved unit

`solar_ready.csv` contains: - `Timestamp` - `Solar (MW)`

The numerical values previously inspected were: - 12,984 records -
minimum 0 - average approximately 15,624.21 - median approximately
1,776.25 - maximum approximately 64,701.19

These values look much more plausible as kW than MW for a solar
installation, but **the unit has not been authoritatively verified**. Do
not silently rename the column or convert it. The original source
documentation, installed capacity and measurement definition must be
checked first.

The solar source and whether it represents measured, simulated,
aggregated or forecast generation also need confirmation. Matching
timestamps with NASA weather does not prove that the weather point and
solar generation refer to the same physical installation.

### 8.4 Merge concept

Construct a NASA timestamp from `YEAR`, `MO`, `DY`, and `HR`, convert
the solar `Timestamp` to datetime, then merge on the common timestamp.
Check: - timestamp timezone / local-time convention, - duplicate
timestamps on both sides, - missing timestamps, - row count before and
after merge, - one-to-one matching, - missing values and invalid NASA
fill codes, - solar target units.

Use an inner join only after confirming that dropping unmatched rows is
appropriate. Print the resulting shape and inspect the first/last rows.

### 8.5 Initial ML feature/target idea

Potential weather inputs `X`: - `ALLSKY_SFC_SW_DWN` - `T2M` - `T2MDEW` -
`RH2M` - `WS10M`

Potential target `y`: - solar generation, only after its units and
source meaning are verified.

Time features such as hour-of-day and day-of-year may be added after
explaining why they help. Historical generation lags may be useful for
forecasting, but they must be created carefully so future values never
leak into the inputs.

### 8.6 Other plant datasets

The archives also contain: - `Plant_1_Generation_Data.csv` -
`Plant_1_Weather_Sensor_Data.csv` - `Plant_2_Generation_Data.csv` -
`Plant_2_Weather_Sensor_Data.csv`

These are a separate dataset family, with inverter-level generation
records and plant weather measurements. They should initially be
processed as separate plant experiments, not blindly appended to the
NASA/solar series. Their date ranges, frequency, plant location,
installed capacity and measurement units must be verified.

Generation records can have multiple inverter rows at the same plant
timestamp. Aggregate the inverter power appropriately before joining to
a single plant-weather row. Explain the aggregation choice.

The additional processed files `solar_features_ready.csv`,
`solar_clean.xlsx`, other Excel copies, and prior forecast-result CSVs
are supporting/reference material. Do not treat duplicate copies or old
model outputs as independent raw training observations.

------------------------------------------------------------------------

## 9. Deviation analysis: correct educational method

The project should distinguish **prediction error** from **plant
performance deviation**.

For a timestamp where actual generation exists:

``` python
error = actual_power - predicted_power
absolute_error = abs(error)
```

A percentage form can be used only with care because dividing by a
near-zero predicted value (especially at night) creates misleading
percentages.

### 9.1 Validation-based threshold

Do not choose a threshold such as 10% or 15% merely by preference.

Recommended educational workflow:

1.  Split the time-ordered dataset chronologically into training,
    validation and test periods.
2.  Train the candidate model using training data only.
3.  Predict the validation period.
4.  Calculate absolute validation errors.
5.  Examine the error distribution and relevant plots.
6.  Calculate a chosen percentile (for example, the 95th percentile) as
    an initial alert threshold.
7.  Explain that this means roughly 95% of validation errors are at or
    below that value; it is not proof that every larger error is a
    physical fault.
8.  Apply the threshold to the later untouched test period and report
    how often it flags observations.
9.  Review false alerts and missed events where ground-truth event
    labels or operational evidence exist.
10. Refine the alert logic only with a documented reason.

For time-dependent data, avoid random row shuffling. Do not use test
data to tune the model or choose the threshold.

Consider separate handling for night-time / near-zero generation and
possibly different operating regimes (e.g. sunrise, daytime, sunset).
Any regime-specific thresholds must be supported by sufficient
validation data.

### 9.2 Evidence shown in the dashboard

For a flagged record, display: - timestamp, - predicted power, - actual
power, - signed error, - absolute error, - threshold, - weather
readings, - relevant comparison with nearby time periods.

Phrase explanations carefully: - "Irradiance was lower than the
nearby/expected pattern" (if data supports it). - "The panel/air
temperature was unusually high relative to the comparison period" (if
data supports it). - "This reading is unusual and needs inspection." Do
not state "inverter failure" unless there is inverter-level evidence.

------------------------------------------------------------------------

## 10. Evaluation and model comparison

For regression, teach and use: - MAE --- average absolute prediction
error. - MSE --- average squared error. - RMSE --- square root of MSE;
expressed in the target unit. - R² --- proportion of target variation
explained relative to a baseline.

Always state the target unit alongside MAE/RMSE. Compare models on the
same chronological validation/test periods. Do not choose a model based
on training score alone.

For a fair experiment: - Keep a simple baseline. - Use the same feature
set and split when comparing models where appropriate. - Scale features
for algorithms that need it (especially KNN and regularized linear
models); fit the scaler on training data only, then transform
validation/test data. - Tree-based models generally do not require
feature scaling. - Record the model, features, split dates, metrics and
threshold used.

------------------------------------------------------------------------

## 11. Frontend/backend architecture

A simple architecture is recommended:

### Frontend

-   HTML for page structure and forms.
-   CSS for layout and styling.
-   Plain JavaScript for form handling, CSV selection/upload,
    validation, `fetch()` requests, displaying results and charts.

### Backend

-   Python with a simple Flask or FastAPI application, after choosing
    one and teaching the team its basics.
-   The backend validates incoming data, applies the same preprocessing
    used during training, loads the saved model and returns prediction
    results.
-   Keep model training in a Jupyter Notebook initially. Save the
    trained model and preprocessing objects only after explaining how
    serialization works.

### API communication

Use a simple JSON request/response. Explain: - endpoint URL, - HTTP
method, - request body, - response JSON, - status codes, -
`response.ok`, - `await response.json()`, - error handling.

Do not put the ML model or secret credentials in frontend JavaScript. Do
not duplicate the ML prediction formula in JavaScript if the Python
model is the source of truth. JavaScript may perform simple display
calculations, but explain exactly which calculations happen in the
browser and which happen in Python.

------------------------------------------------------------------------

## 12. AI code-generation rules --- mandatory

Any AI helping this project must follow these rules.

### 12.1 Explainability first

-   Every line of generated code must be explainable to a
    beginner/intermediate student.
-   Before giving a large code block, explain its purpose and the
    sequence of operations.
-   After each important block, explain the important lines in simple
    language.
-   Use familiar variable names and syntax.
-   Avoid one-liners, nested comprehensions, decorators, lambda-heavy
    code, metaprogramming, complex classes, advanced abstractions, and
    clever tricks unless the team asks for them and receives a clear
    explanation.
-   Do not hide essential ML steps inside pipelines or helper functions
    before teaching those steps individually.
-   If using a library method, explain what it does, what input it
    receives, and what it returns.
-   Do not invent that the students have already learned a topic.

### 12.2 Build incrementally

-   Work in small stages.
-   Do not generate the entire application in one enormous response.
-   Explain what file to create, where to save it, and how to run it.
-   Give expected output or a simple check after each stage.
-   Keep a working version before making the next change.
-   When modifying existing code, state exactly what to add, replace, or
    keep.
-   Do not silently rewrite unrelated files.

### 12.3 Match student style, but improve responsibly

-   Prefer plain Python, Pandas, NumPy, Matplotlib, Seaborn and
    scikit-learn.
-   Prefer plain HTML, CSS and JavaScript.
-   Use readable functions and comments.
-   Keep the same learning order as class practicals.
-   Improve invalid HTML, unsafe DOM insertion, data leakage, poor
    variable names, and fragile layout choices when necessary, but
    explain the improvement and why it is safer.
-   Do not copy mistakes just to imitate the old code.
-   Do not use a new framework or advanced library merely because it is
    fashionable.

### 12.4 Oral evaluation preparation

For each major code section, prepare: - What does this line do? - Why is
this library imported? - What is the input and output? - What happens if
this value is missing? - Why was this model selected? - Why is scaling
needed or not needed? - How is the model evaluated? - How is the
threshold calculated? - What does the API return? - How does the HTML ID
connect to JavaScript? - How does the CSS selector apply to the element?

The team should be able to explain the code without relying on the AI
during evaluation.

### 12.5 Do not overstate student knowledge

When a new concept is necessary: 1. Label it as **NEW TOPIC**. 2.
Explain it using a simple example. 3. Explain why this project needs it.
4. Give a small practice example. 5. Only then use it in project code.

------------------------------------------------------------------------

## 13. Recommended development order

1.  Confirm the meaning, source and unit of the solar target.
2.  Inspect the two initial CSVs and construct/verify timestamps.
3.  Merge weather and solar records.
4.  Perform data cleaning and exploratory analysis.
5.  Plot weather and solar relationships.
6.  Build a simple Linear Regression baseline.
7.  Evaluate it using chronological validation.
8.  Compare Polynomial/Ridge/Lasso and tree-based regressors.
9.  Select a model based on validation results and final test
    performance.
10. Establish and test the deviation threshold.
11. Build the Python API.
12. Build the HTML/CSS/JavaScript frontend.
13. Connect frontend and backend.
14. Test manual inputs, CSV upload, invalid inputs, missing values and
    error cases.
15. Prepare a code explanation and viva-question guide.

Do not skip data validation or unit verification to move faster.

------------------------------------------------------------------------

## 14. Communication style expected from the AI

-   Use simple, direct English.
-   Explain technical words the first time they appear.
-   Be friendly and collaborative, but do not agree with an incorrect
    assumption just to be encouraging.
-   Correct mistakes respectfully and explain the reason.
-   Separate verified facts, assumptions and recommendations.
-   When the data does not prove something, say so.
-   Give practical examples using solar/weather data.
-   Address one stage at a time and wait for the team to confirm before
    moving to a large next stage.
-   Do not overwhelm students with a long list of unrelated advanced
    alternatives.

------------------------------------------------------------------------

## 15. Final instruction to any AI

You are assisting a student team, not delivering a black-box product.

Your goal is to help the team produce a technically sound solar
generation prediction and deviation-analysis project **that the students
themselves understand**.

Before writing code: 1. Read this entire `project.md`. 2. Respect the
syllabus and coding patterns described here. 3. Inspect the actual
project files and data before assuming their structure. 4. State any new
concepts before introducing them. 5. Build incrementally and explain
every important line. 6. Never fabricate data, units, results, model
scores, or fault explanations.

**Success means both a working project and a team that can confidently
explain every important line of it.**
