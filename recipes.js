(function () { 
  const storageKey = "fridgekeeper-items-v1"; //storage key to save items within a browser. Tested: use on phone, close tabs and app, reopen and list is still there.
  const apiBase = "https://www.themealdb.com/api/json/v1/1"; //api link
  const maxIngredients = 5; // 5 ingredients at a time
  const maxRecipes = 9; // 9 recipes at a time
  const ingredientList = document.getElementById("ingredient-list"); // store the elements with id of ingredient-list 
  const ingredientCount = document.getElementById("ingredient-count"); // store the elements with id of ingredient-count
  const ingredientSummary = document.getElementById("ingredient-summary"); // store the elements with id of ingredient-summary
  const ingredientNote = document.getElementById("ingredient-note"); // store the elements with id of ingredient-note
  const searchButton = document.getElementById("search-button"); // store the elements with id of search-button
  const searchButtonLabel = document.getElementById("search-button-label"); // store the elements with id of search-button-label
  const message = document.getElementById("recipe-message"); // store the elements with id of recipe-message
  const results = document.getElementById("recipe-results"); // store the elements with id of recipe-results
  const resultsCount = document.getElementById("results-count"); // store the elements with id of results-count
  const emptyState = document.getElementById("recipe-empty"); // store the elements with id of recipe-empty 
  const emptyText = document.getElementById("recipe-empty-text");// store the elements with id of recipe-empty-text
  let ingredients = []; //empty list for the ingredients to be stored
  let selectedIngredients = new Set(); //make a set for selected ingredients
  let searchNumber = 0; 

  function showMessage(text, type) {
    message.textContent = text; //put message on page
    message.className = "recipe-message" + (type ? " " + type : ""); //recipe-message class, if there is a value, add a space
    message.hidden = !text; // hides message
  }

  //same as script.js function
  function getDaysUntil(expiry) { // show on the top section how long the item has left
    const parts = expiry.split("-").map(Number); // expiry date split by -
    const expiryDay = Date.UTC(parts[0], parts[1] - 1, parts[2]); // store the date of expiry
    const today = new Date(); // store todays date
    const todayDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()); // the date of today
    return Math.round((expiryDay - todayDay) / 86400000); // switch the total miliseconds to days
  }


  //a note: if you add the item canned olives instead of just olives, it will not show up on the recipe list
  function readFridgeItems() {
    try {
      const saved = localStorage.getItem(storageKey); // get the items saved within the storage key
      if (saved === null) return []; // if theres nothing in the list, show that there's nothing.

      const parsed = JSON.parse(saved); // parse items into a readable JSON
      if (!Array.isArray(parsed) || parsed.some(function (item) { // if the data is an array and there are not invalid items
        return !item || typeof item.name !== "string" || //make sure name is a string
          typeof item.expiry !== "string" || // make sure expiration is also a string
          !/^\d{4}-\d{2}-\d{2}$/.test(item.expiry); // make sure the expiration is in the form year, month, day.
      })) {
        throw new Error("Saved fridge items have an unexpected format."); // in case of an error, it will throw this message
      }
      return parsed;
    } catch (error) { //more error catching
      showMessage("Your fridge list couldn’t be read. Return to the fridge page to check your saved items.", "error");
      return [];
    }
  }

  function normalizeIngredient(name) {
    return name.trim().toLowerCase().replace(/\s+/g, "_"); //
  } //make the item name readable for the api to work

  function getSoonestIngredients(items) { 
    const seen = new Set(); // make new set
    return items // list the items
      .filter(function (item) { //filter by expiry
        return getDaysUntil(item.expiry) >= 0;
      })
      .sort(function (a, b) { // compare each item to organize by expiry
        return a.expiry.localeCompare(b.expiry) || a.name.localeCompare(b.name);
      })
      .filter(function (item) { 
        const key = normalizeIngredient(item.name);
        if (!key || seen.has(key)) return false; // if the input isn't valid after cleaning, return false
        seen.add(key); // add key to the set
        return true;
      })
      .slice(0, maxIngredients); // 
  }
// 1 and 0 days left have special cases because one is singular and the other can just say expires today
  function formatExpiry(days) {
    if (days === 0) return "Expires today";
    if (days === 1) return "1 day left";
    return days + " days left";
  }
// put ingredients at the top of the page
  function renderIngredients() {
    ingredientList.replaceChildren(); //wipe what we got so we can rebuild
    ingredientCount.textContent = String(selectedIngredients.size); // what items are selected are turned into a string
    ingredientCount.setAttribute("aria-label", selectedIngredients.size + " of " + ingredients.length + " ingredients selected"); // for screenreaders (accessibility)
    searchButton.disabled = selectedIngredients.size === 0; // can't search when nothing is selected

    if (ingredients.length === 0) {
      ingredientSummary.textContent = "No current fridge ingredients to search.";
      ingredientNote.textContent = "Add food to your fridge first. Expired items are left out of recipe searches.";
      return;
    } // if there is nothing in the list

    ingredientSummary.textContent = selectedIngredients.size + " of " + ingredients.length + " ingredients selected."; //tells you how many ingredients are selected
    ingredientNote.textContent = "Click an ingredient to include or exclude it. Recipes are ranked by how many selected ingredients they use."; // tells user how it works
    ingredients.forEach(function (item) { // set up the variables for expiration days, cleaned up strings, which things are selected
      const days = getDaysUntil(item.expiry);
      const key = normalizeIngredient(item.name);
      const isSelected = selectedIngredients.has(key);
      const chip = document.createElement("button"); //create a button
      chip.type = "button"; // listen for a click
      chip.className = "ingredient-chip" + (days <= 3 ? " red" : days <= 7 ? " yellow" : "") + (isSelected ? " selected" : ""); //what color the selected items should be
      chip.setAttribute("aria-pressed", String(isSelected)); // add accessibility for screen readers again

      const name = document.createElement("span"); // create a new span element store it in name
      name.textContent = item.name; // make the item show up in text
      const expiry = document.createElement("span"); //create span for expiry
      expiry.className = "ingredient-expiry"; // give it a class so we can connect css and js
      expiry.textContent = formatExpiry(days); //show expiry

      chip.append(name, expiry); // back to the button
      chip.addEventListener("click", function () { //listen for click
        if (selectedIngredients.has(key)) {
          selectedIngredients.delete(key); //clean it up if it needs it
        } else {
          selectedIngredients.add(key); // otherwise show it 
        }

        searchNumber += 1; // clear out old search
        searchButtonLabel.textContent = "Find recipes"; //shows up on button
        results.replaceChildren(); // clear the results
        resultsCount.textContent = ""; // clear recipe count
        emptyState.hidden = false; //show its empty
        emptyState.querySelector("strong").textContent = "No recipes yet"; // message for when its empty
        emptyText.textContent = selectedIngredients.size === 0 // scenarios where its empty
          ? "Select at least one ingredient to search for recipes." //none selected
          : "Click Find recipes to search with your selected ingredients."; // haven't clicked button yet
        showMessage(""); //clear message
        renderIngredients();
      });
      ingredientList.append(chip);
    });
  }
//getting the url and checking the response for the api
  async function fetchJson(url) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error("Recipe service returned HTTP " + response.status + ".");
    }
    return response.json();
  }
//connect ingredients 
  async function fetchMealsByIngredient(ingredient) {
    const query = encodeURIComponent(normalizeIngredient(ingredient.name)); //turns cleaned up strings of items into a format that can be put into the url of the api for searching
    const data = await fetchJson(apiBase + "/filter.php?i=" + query); // change the url so that you can search by item
    return Array.isArray(data.meals) ? data.meals : []; //empty list
  }
// for details of each recipe/meal
  async function fetchMealDetails(mealId) { 
    const data = await fetchJson(apiBase + "/lookup.php?i=" + encodeURIComponent(mealId));
    if (!Array.isArray(data.meals) || !data.meals[0]) {
      throw new Error("Recipe details were not available.");
    }
    return data.meals[0];
  }
// format for listed ingredients for each meal
  function formatIngredients(meal) {
    const formatted = [];
    for (let index = 1; index <= 20; index += 1) {
      const ingredient = meal["strIngredient" + index];
      const measure = meal["strMeasure" + index];
      if (ingredient && ingredient.trim()) {
        formatted.push((measure ? measure.trim() + " " : "") + ingredient.trim());
      }
    }
    return formatted;
  }
// add everything we did above to the page
  function appendText(parent, tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    element.textContent = text;
    parent.append(element);
    return element;
  }
// make sure that the link is safe to add to elements
  function safeLink(value) {
    if (!value) return null;
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
    } catch (error) {
      return null;
    }
  }
// how the cards will look on the webpage
  function createRecipeCard(meal, matchedIngredients) {
    const column = document.createElement("div"); // new div for the column
    column.className = "col"; // give class name to connect to css
    const card = document.createElement("article"); //create article element for the card
    card.className = "card h-100 recipe-card"; // add the rest to the class 

    const imageUrl = safeLink(meal.strMealThumb); //to add the picture from the website 
    if (imageUrl) {
      const image = document.createElement("img"); // make it an img element
      image.className = "card-img-top"; // give class for css
      image.src = imageUrl; 
      image.alt = meal.strMeal ? "Photo of " + meal.strMeal : "Recipe photo"; // for accessibility
      image.loading = "lazy"; // don't make the load so aggressive
      card.append(image); //add it to the page
    }

    const body = document.createElement("div"); // create div for the body
    body.className = "card-body d-flex flex-column"; // add its class attributes
    const tags = document.createElement("div"); //div for tags associated with them
    tags.className = "recipe-tags"; //another attribute for the class 
    if (meal.strCategory) appendText(tags, "span", "recipe-tag", meal.strCategory); 
    if (meal.strArea) appendText(tags, "span", "recipe-tag", meal.strArea);
    body.append(tags); //add the tags with these three lines

// add the body text with matches, lables and title of recipe.
    appendText(body, "h3", "card-title", meal.strMeal || "Untitled recipe"); 
    const match = document.createElement("p");
    match.className = "recipe-match";
    const matchLabel = document.createElement("strong");
    matchLabel.textContent = matchedIngredients.length + (matchedIngredients.length === 1 ? " fridge match" : " fridge matches");
    match.append(matchLabel, document.createTextNode(": " + matchedIngredients.join(", ")));
    body.append(match);
// add details we established above, with ingredients and summary
    const details = document.createElement("details");
    details.className = "recipe-details";
    appendText(details, "summary", "", "Ingredients and instructions");
    appendText(details, "h3", "", "Ingredients");
    const ingredientItems = formatIngredients(meal);
    const ingredientList = document.createElement("ul");
    ingredientItems.forEach(function (ingredient) {
      appendText(ingredientList, "li", "", ingredient);
    });
    details.append(ingredientList);
//add instructions if available
    appendText(details, "h3", "", "Instructions");
    appendText(details, "p", "recipe-instructions", meal.strInstructions || "Instructions are not available.");
    body.append(details);

//establish the source
    const source = safeLink(meal.strSource) || safeLink(meal.strYoutube);
    if (source) {
      const sourceLink = appendText(body, "a", "recipe-source", "View original recipe"); //put text from source into these elements on the webpage
      sourceLink.href = source; //give link
      sourceLink.target = "_blank";
      sourceLink.rel = "noopener noreferrer"; //open link in new tab if clicked
    }

    card.append(body);
    column.append(card);
    return column;
  }
// configure the search recipes to have the tag showing what ingredients match adding text for when its loading
  async function searchRecipes() {
    const searchIngredients = ingredients.filter(function (item) {
      return selectedIngredients.has(normalizeIngredient(item.name));
    });
    if (searchIngredients.length === 0) { //ensure user picks an item before search
      showMessage("Select at least one non-expired ingredient before searching.", "warning");
      return;
    }

    const currentSearch = ++searchNumber; //makes it so a new search can start
    searchButton.disabled = true; // while searching, can't press the button
    searchButtonLabel.textContent = "Searching…"; //change button text to searching...
    results.replaceChildren(); //clear list
    resultsCount.textContent = ""; //clear result count for last search
    emptyState.hidden = true; //get rid of empty state message
    showMessage("Searching TheMealDB for recipes using your selected ingredients."); 

    //fetch the meals by the ingredients 
    try {
      const ingredientResults = await Promise.allSettled(searchIngredients.map(fetchMealsByIngredient));
      if (currentSearch !== searchNumber) return;

      const recipeMatches = new Map();
      const failedIngredients = []; //list for ingredients that failed
      ingredientResults.forEach(function (result, index) {
        if (result.status === "rejected") { //if the results are rejected 
          failedIngredients.push(searchIngredients[index].name);
          return;
        }
        result.value.forEach(function (meal) {
          if (!meal || !meal.idMeal) return;
          let match = recipeMatches.get(meal.idMeal); //get the matches with meal
          if (!match) { // if there is no match
            match = { preview: meal, matchedIngredients: [] };
            recipeMatches.set(meal.idMeal, match);
          }
          match.matchedIngredients.push(searchIngredients[index].name); //push matches
        });
      });

      // rank matches based on how many items match with the recipe 
      const rankedMatches = Array.from(recipeMatches.values())
        .sort(function (a, b) {
          return b.matchedIngredients.length - a.matchedIngredients.length ||
            (a.preview.strMeal || "").localeCompare(b.preview.strMeal || "");
        })
        .slice(0, maxRecipes);

      if (rankedMatches.length === 0) { // if the lengs is exactly 0, clear the list and have the list show 0 recipes
        results.replaceChildren();
        resultsCount.textContent = "0 recipes";
        emptyState.hidden = false;
        emptyState.querySelector("strong").textContent = "No recipes found";
        emptyText.textContent = failedIngredients.length === searchIngredients.length
          ? "The recipe service couldn’t be reached. Check your connection and try again." //if no connection show:
          : "Try common ingredient names such as chicken, tomato, or rice."; //if item names are like "canned olives" prompt user to use common names
        if (failedIngredients.length === searchIngredients.length) { //handle errors
          showMessage("TheMealDB could not be reached for any of the selected ingredients.", "error");
        } else if (failedIngredients.length > 0) {
          showMessage("Couldn’t search: " + failedIngredients.join(", ") + ".", "warning");
        } else {
          showMessage("");
        }
        return;
      }
// fetch everything needed for every ranked result
      const detailedResults = await Promise.allSettled(rankedMatches.map(function (match) {
        return fetchMealDetails(match.preview.idMeal).then(function (meal) {
          return { meal: meal, matchedIngredients: match.matchedIngredients };
        });
      }));
      if (currentSearch !== searchNumber) return;

      let renderedCount = 0;
      detailedResults.forEach(function (result) { // show results unless they've already been shown and append the recipe card
        if (result.status !== "fulfilled") return;
        results.append(createRecipeCard(result.value.meal, result.value.matchedIngredients));
        renderedCount += 1; //clear it
      });

      resultsCount.textContent = renderedCount + (renderedCount === 1 ? " recipe" : " recipes");
      emptyState.hidden = renderedCount > 0;
      if (renderedCount === 0) {
        emptyState.querySelector("strong").textContent = "Recipe details unavailable";
        emptyText.textContent = "The recipe service returned matches, but their details couldn’t be loaded. Please try again.";
      }
// add warnings into a list, like "couldn't search green beans" and add each warning shown into the empty list made
      const warnings = [];
      if (failedIngredients.length > 0) {
        warnings.push("Couldn’t search: " + failedIngredients.join(", ") + ".");
      }
      const failedDetails = detailedResults.length - renderedCount;
      if (failedDetails > 0) { // more than one warning should show what failed
        warnings.push(failedDetails + (failedDetails === 1 ? " recipe detail" : " recipe details") + " couldn’t be loaded.");
      }
      showMessage(warnings.join(" "), warnings.length ? "warning" : "");
    } catch (error) { // account for the errors that could occur, clear the results, show message that states the messages couldn't be loaded
      if (currentSearch !== searchNumber) return;
      results.replaceChildren(); 
      resultsCount.textContent = "";
      emptyState.hidden = false;
      emptyState.querySelector("strong").textContent = "Couldn’t load recipes";
      emptyText.textContent = "Check your internet connection and try searching again.";
      showMessage("TheMealDB request failed: " + error.message, "error");
    } finally { // 
      if (currentSearch === searchNumber) {
        searchButton.disabled = selectedIngredients.size === 0; //don't allow searches if nothing is selected
        searchButtonLabel.textContent = "Find recipes"; // button label back to find recipes
      }
    }
  }
// search button listener, read items, make a new set depending on what items are selected and clean up the output
  searchButton.addEventListener("click", searchRecipes); 
  ingredients = getSoonestIngredients(readFridgeItems());
  selectedIngredients = new Set(ingredients.map(function (item) {
    return normalizeIngredient(item.name);
  }));
  renderIngredients();
})();
