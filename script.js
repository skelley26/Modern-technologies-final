(function () { //add get element by id so we can connect this to the main html page
  const storageKey = "fridgekeeper-items-v1";
  const form = document.getElementById("add-form");
  const nameInput = document.getElementById("food-name");
  const dateInput = document.getElementById("expiry-date");
  const list = document.getElementById("food-list");
  const emptyState = document.getElementById("empty-state");
  const itemCount = document.getElementById("item-count");
  const notice = document.getElementById("notice");
  let items = [];

  function showNotice(message) { //
    notice.textContent = message;
    notice.hidden = !message;
  }

  function loadItems() {
    try {
      const stored = localStorage.getItem(storageKey); //Get the storage key so that the added items can be retrieved 
      if (stored === null) return []; //if there's nothing in that list, show that its empty
      const parsed = JSON.parse(stored); //swtiches json text of the stored items into something js can read
      if (!Array.isArray(parsed) || parsed.some(function (item) { //if its an array, return the item with the expiration date
        return !item || typeof item.id !== "string" ||
          typeof item.name !== "string" ||
          typeof item.expiry !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(item.expiry); //format is 4 characters for the year, 2 for day and month
      })) {
        throw new Error("Saved fridge data has an unexpected format."); //just in case the format is not fitting the above
      }
      return parsed;
    } catch (error) {
      showNotice("Your saved fridge list couldn’t be read. You can add items again, but the old saved data may need attention.");
      return []; //When the saved data is lost, this is thrown. Hopefully that doesn't happen because I will cry.
    }
  }

  function saveItems() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(items)); //turn the array into a json string and store it in the storage key
      showNotice("");
    } catch (error) { //if for some reason it couldn't be saved
      showNotice("Your changes are shown for now, but couldn’t be saved in this browser.");
    }
  }

  function daysUntil(expiry) {
    const parts = expiry.split("-").map(Number); // so that the date until expiry is separated by -
    const expiryDay = Date.UTC(parts[0], parts[1] - 1, parts[2]);
    const now = new Date(); // set it up so that we can get the current date and store it as a new date
    const todayDay = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()); // get the current date
    return Math.round((expiryDay - todayDay) / 86400000); // return the expiry day and today's day is returned in miliseconds, so we have to divide by how many miliseconds in the day and round to a whole number of days.
  }

  function getStatus(days) {
    if (days < 0) return { color: "red", label: "Expired" }; // take what we did above and make limits depending on how long they have. make the color red if days <0
    if (days <= 3) return { color: "red", label: days === 0 ? "Last Day!" : days + (days === 1 ? " day left" : " days left") }; // if its the last day, it reads last day, if there is one day left, make it singular, otherwise plural
    if (days <= 7) return { color: "yellow", label: days + " days left" }; // less than or = to, make it yellow
    return { color: "green", label: days + " days left" }; // otherwise if it's all good, make it green
  }
//here's the rough part. lets set up the container that will hold the list and connect the css
  function createFoodItem(item) {
    const days = daysUntil(item.expiry); // store above in days
    const status = getStatus(days); // store status of above in status string
    const row = document.createElement("li"); // make each item a list item (li is list in html)
    row.className = "food-item"; // each row is a food item

    const main = document.createElement("div"); //create html div with main
    main.className = "food-main"; // make the class of said div food-main
    const indicator = document.createElement("span"); // create a span and store into a span element
    indicator.className = "food-indicator" + (status.color === "green" ? "" : " " + status.color); // food indicator is the little dot next to the item. 
    indicator.setAttribute("aria-label", status.color + " expiration status"); // accessibility for screen readers so they know what they are looking at. it'll say something like red, 2 days left
    const details = document.createElement("div"); //create div for the details
    details.style.minWidth = "0"; //
    const name = document.createElement("div"); //div for names of food
    name.className = "food-name"; // ^^
    name.textContent = item.name; // make the text whatever the food entered was
    const date = document.createElement("div"); //create div for the date
    date.className = "food-date"; // ^^
    date.textContent = "Expires " + new Date(item.expiry + "T00:00:00").toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric"
    }); // add to the text the date that it expires in this format: short month name, day #, year #. ex: Dec 17, 2026
    details.append(name, date); //append the changes above
    main.append(indicator, details); // append both details and the color indicator 

    const meta = document.createElement("div"); //another div for meta
    meta.className = "food-meta"; //^^ give class name
    const freshness = document.createElement("span"); //freshness span element
    freshness.className = "freshness" + (status.color === "green" ? "" : " " + status.color); //class for freshness changes color based on freshness. see getstatus for that
    freshness.textContent = status.label; // put the status in text
    const remove = document.createElement("button"); // button attribute to remove items in the list
    remove.className = "remove-button"; //^^ give it a class
    remove.type = "button"; // it's a button (duh)
    remove.setAttribute("aria-label", "Remove " + item.name); // for accessibility reasons. It will read "remove (item)" for those who can't see the screen.
    remove.title = "Remove item"; //actually removes the item
    remove.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.75 7.25h14.5m-12.5 0 .75 12h9l.75-12M9.25 7.25V4.75h5.5v2.5m-4.5 3v5.5m3.5-5.5v5.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    // sets up the icon for the trash can (thank you AI)
    remove.addEventListener("click", function () {
      items = items.filter(function (candidate) { // when the button is clicked, it removes the item
        return candidate.id !== item.id;
      });
      saveItems(); //saves its work
      render(); //shows that its gone, keeping the other lines not clicked
    });
    meta.append(freshness, remove); //remove the freshness text 
    row.append(main, meta); // put all the information within main and meta in the list
    return row; //show the row 
  }

  function render() { // how we build that list we see on the page, used above
    list.replaceChildren(); // rebuild the list. if it were just this line the whole thing would be empty
    const sorted = items.slice().sort(function (a, b) { // holds the list, sorted by expiry, showing the soonest to expire on top 
      return a.expiry.localeCompare(b.expiry) || a.name.localeCompare(b.name); // we're comparing item a and item b, sorting it by what expiry dates they have
    }); // that weird || in the middle means if a and b are equal to each other, move on to the next.
    sorted.forEach(function (item) { // for each item that has passed through the above process:
      list.append(createFoodItem(item)); // append the results
    });
    emptyState.hidden = sorted.length > 0; // if there's nothing there, hide it
    itemCount.textContent = String(sorted.length); // add it to the text content you see on the webpage
    itemCount.setAttribute("aria-label", sorted.length + (sorted.length === 1 ? " item" : " items"));
  } // for the accessibility, screen readers.

  form.addEventListener("submit", function (event) { // run when the user submits
    event.preventDefault(); // stops webpage from reloading every single time
    const name = nameInput.value.trim(); //remove any spaces
    const expiry = dateInput.value; // find expiration date
    if (!name || !expiry) return; // if they are both empty, break

    items.push({ // this is to add an id to each added item so that the list is saved within the browser you use. DOES NOT WORK ACROSS PLATFORMS.
      id: Date.now().toString(36) + Math.random().toString(36).slice(2), // timestamp + string
      name: name, //store name
      expiry: expiry //store expiry
    });
    saveItems(); //run function
    render(); // run function
    form.reset(); //clear field once items added
    nameInput.focus(); //cursor stays in the input box so you can keep adding things. A little annoying on mobile, but that's ok.
  });

  items = loadItems(); //Load the list of items
  render(); //refresh
})();
