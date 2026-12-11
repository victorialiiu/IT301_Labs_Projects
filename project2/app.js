const firebaseConfig = {
  apiKey: "AIzaSyBrjqvpvL4VMzK6T_-inUk76K6Vk_28lt8",
  authDomain: "plant-watering-scheduler.firebaseapp.com",
  projectId: "plant-watering-scheduler",
  storageBucket: "plant-watering-scheduler.firebasestorage.app",
  messagingSenderId: "422801277479",
  appId: "1:422801277479:web:a4f7311f08792595e58402"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

let currentUser = null;
let plants = [];
let editingId = "";

const signInSection = document.getElementById("sign-in-section");
const signInForm = document.getElementById("sign-in-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const signInError = document.getElementById("sign-in-error");
const createAccountButton = document.getElementById("create-account-button");
const signOutButton = document.getElementById("sign-out-button");
const userInfo = document.getElementById("user-info");
const userEmail = document.getElementById("user-email");
const mainNav = document.getElementById("main-nav");
const appArea = document.getElementById("app-area");

const messageBox = document.getElementById("message");
const totalCount = document.getElementById("total-count");
const dueCount = document.getElementById("due-count");
const overdueCount = document.getElementById("overdue-count");
const waterTodayList = document.getElementById("water-today-list");
const waterTodayEmpty = document.getElementById("water-today-empty");

const plantForm = document.getElementById("plant-form");
const formSection = document.getElementById("plant-form-section");
const formTitle = document.getElementById("form-title");
const nameInput = document.getElementById("plant-name");
const locationInput = document.getElementById("plant-location");
const intervalInput = document.getElementById("plant-interval");
const lastWateredInput = document.getElementById("plant-last-watered");
const sunlightInput = document.getElementById("plant-sunlight");
const saveButton = document.getElementById("save-button");
const cancelButton = document.getElementById("cancel-button");

const searchInput = document.getElementById("search");
const filterSunlight = document.getElementById("filter-sunlight");
const filterStatus = document.getElementById("filter-status");
const clearFiltersButton = document.getElementById("clear-filters");
const plantCount = document.getElementById("plant-count");
const loadingText = document.getElementById("loading");
const plantList = document.getElementById("plant-list");
const plantListEmpty = document.getElementById("plant-list-empty");

function getToday() {
  return new Date().toLocaleDateString("en-CA");
}

function getDaysLeft(plant) {
  const lastWatered = new Date(plant.lastWatered + "T00:00");
  const today = new Date(getToday() + "T00:00");
  const daysSinceWatered = Math.round((today - lastWatered) / (1000 * 60 * 60 * 24));
  return plant.interval - daysSinceWatered;
}

function getNextDue(plant) {
  const nextDue = new Date(plant.lastWatered + "T00:00");
  nextDue.setDate(nextDue.getDate() + plant.interval);
  return nextDue.toDateString();
}

function formatDate(dateText) {
  return new Date(dateText + "T00:00").toDateString();
}

function getStatus(daysLeft) {
  if (daysLeft < 0) {
    return "Overdue";
  } else if (daysLeft === 0) {
    return "Due";
  } else {
    return "Not due";
  }
}

function getStatusText(daysLeft) {
  if (daysLeft < 0) {
    return `${-daysLeft} day(s) overdue`;
  } else if (daysLeft === 0) {
    return "Due today";
  } else {
    return `Due in ${daysLeft} day(s)`;
  }
}

function getStatusClass(daysLeft) {
  if (daysLeft < 0) {
    return "overdue";
  } else if (daysLeft === 0) {
    return "due";
  } else {
    return "not-due";
  }
}

function showMessage(text, isError = false) {
  messageBox.textContent = text;
  messageBox.classList.remove("hidden");

  if (isError) {
    messageBox.classList.add("error-box");
  } else {
    messageBox.classList.remove("error-box");
  }

  setTimeout(() => {
    messageBox.classList.add("hidden");
  }, 4000);
}

async function loadPlants() {
  loadingText.classList.remove("hidden");

  try {
    const snapshot = await db.collection("plants")
      .where("userId", "==", currentUser.uid)
      .get();

    plants = [];
    snapshot.forEach((doc) => {
      const plant = doc.data();
      plant.id = doc.id;
      plant.daysLeft = getDaysLeft(plant);
      plants.push(plant);
    });

    plants.sort((a, b) => a.daysLeft - b.daysLeft);
    showPlants();
  } catch (error) {
    console.log("Oops:", error);
    showMessage("Could not load your plants. Please try again.", true);
  }

  loadingText.classList.add("hidden");
}

function showPlants() {
  updateSummary();
  showWaterToday();
  showPlantList();
}

function updateSummary() {
  const duePlants = plants.filter((plant) => plant.daysLeft === 0);
  const overduePlants = plants.filter((plant) => plant.daysLeft < 0);

  totalCount.textContent = plants.length;
  dueCount.textContent = duePlants.length;
  overdueCount.textContent = overduePlants.length;
}

function addLine(card, label, value) {
  const line = document.createElement("p");
  const bold = document.createElement("strong");
  bold.textContent = `${label}: `;
  line.appendChild(bold);
  line.append(value);
  card.appendChild(line);
}

function addButton(card, text, className, callback) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  if (className !== "") {
    button.className = className;
  }
  button.addEventListener("click", callback);
  card.appendChild(button);
}

function createPlantCard(plant, showDetails) {
  const card = document.createElement("div");
  card.className = "plant";

  const title = document.createElement("h3");
  title.textContent = plant.name;
  card.appendChild(title);

  const status = document.createElement("p");
  status.className = `status ${getStatusClass(plant.daysLeft)}`;
  status.textContent = getStatusText(plant.daysLeft);
  card.appendChild(status);

  if (showDetails) {
    addLine(card, "Location", plant.location);
    addLine(card, "Water every", `${plant.interval} day(s)`);
    addLine(card, "Last watered", formatDate(plant.lastWatered));
    addLine(card, "Next due", getNextDue(plant));
    addLine(card, "Sunlight", plant.sunlight);
  } else {
    const info = document.createElement("p");
    info.textContent = `${plant.location}, every ${plant.interval} day(s)`;
    card.appendChild(info);
  }

  addButton(card, "Mark as Watered", "", () => markWatered(plant));

  if (showDetails) {
    addButton(card, "Edit", "gray-button", () => startEdit(plant));
    addButton(card, "Delete", "delete-button", () => deletePlant(plant));
  }

  return card;
}

function showWaterToday() {
  waterTodayList.textContent = "";
  const needWater = plants.filter((plant) => plant.daysLeft <= 0);

  for (const plant of needWater) {
    waterTodayList.appendChild(createPlantCard(plant, false));
  }

  if (needWater.length === 0) {
    waterTodayEmpty.classList.remove("hidden");
  } else {
    waterTodayEmpty.classList.add("hidden");
  }
}

function showPlantList() {
  const searchText = searchInput.value.trim().toLowerCase();
  const sunlight = filterSunlight.value;
  const status = filterStatus.value;

  const matches = plants.filter((plant) => {
    const nameAndLocation = `${plant.name} ${plant.location}`.toLowerCase();
    const searchOk = nameAndLocation.includes(searchText);
    const sunlightOk = sunlight === "All" || plant.sunlight === sunlight;
    const statusOk = status === "All" || getStatus(plant.daysLeft) === status;
    return searchOk && sunlightOk && statusOk;
  });

  plantList.textContent = "";
  for (const plant of matches) {
    plantList.appendChild(createPlantCard(plant, true));
  }

  plantCount.textContent = `Showing ${matches.length} of ${plants.length} plants`;

  if (plants.length === 0) {
    plantListEmpty.textContent = "You have not added any plants yet.";
    plantListEmpty.classList.remove("hidden");
  } else if (matches.length === 0) {
    plantListEmpty.textContent = "No plants match your search.";
    plantListEmpty.classList.remove("hidden");
  } else {
    plantListEmpty.classList.add("hidden");
  }
}

function clearFilters() {
  searchInput.value = "";
  filterSunlight.value = "All";
  filterStatus.value = "All";
  showPlantList();
}

function showFieldError(input) {
  input.classList.add("invalid");
  document.getElementById(`${input.id}-error`).classList.add("show");
}

function hideFieldError(event) {
  const input = event.target;
  if (input.classList.contains("invalid")) {
    input.classList.remove("invalid");
    document.getElementById(`${input.id}-error`).classList.remove("show");
  }
}

function clearErrors() {
  const inputs = [nameInput, locationInput, intervalInput, lastWateredInput, sunlightInput, emailInput, passwordInput];
  inputs.forEach((input) => {
    input.classList.remove("invalid");
    document.getElementById(`${input.id}-error`).classList.remove("show");
  });
}

function validatePlantForm() {
  let isValid = true;
  const interval = Number(intervalInput.value);

  if (nameInput.value.trim() === "") {
    showFieldError(nameInput);
    isValid = false;
  }

  if (locationInput.value.trim() === "") {
    showFieldError(locationInput);
    isValid = false;
  }

  if (!Number.isInteger(interval) || interval < 1 || interval > 60) {
    showFieldError(intervalInput);
    isValid = false;
  }

  if (lastWateredInput.value === "" || lastWateredInput.value > getToday()) {
    showFieldError(lastWateredInput);
    isValid = false;
  }

  if (sunlightInput.value === "") {
    showFieldError(sunlightInput);
    isValid = false;
  }

  return isValid;
}

function resetForm() {
  plantForm.reset();
  editingId = "";
  formTitle.textContent = "Add a Plant";
  saveButton.textContent = "Save Plant";
  cancelButton.classList.add("hidden");
  clearErrors();
}

async function savePlant(event) {
  event.preventDefault();
  clearErrors();

  if (!validatePlantForm()) {
    showMessage("Please fix the fields marked in red.", true);
    return;
  }

  const plant = {
    name: nameInput.value.trim(),
    location: locationInput.value.trim(),
    interval: Number(intervalInput.value),
    lastWatered: lastWateredInput.value,
    sunlight: sunlightInput.value,
    userId: currentUser.uid
  };

  try {
    if (editingId === "") {
      await db.collection("plants").add(plant);
      showMessage(`${plant.name} was added.`);
    } else {
      await db.collection("plants").doc(editingId).update(plant);
      showMessage(`${plant.name} was updated.`);
    }
    resetForm();
    await loadPlants();
  } catch (error) {
    console.log("Oops:", error);
    showMessage("Could not save the plant. Please try again.", true);
  }
}

function startEdit(plant) {
  clearErrors();
  editingId = plant.id;
  nameInput.value = plant.name;
  locationInput.value = plant.location;
  intervalInput.value = plant.interval;
  lastWateredInput.value = plant.lastWatered;
  sunlightInput.value = plant.sunlight;

  formTitle.textContent = `Edit ${plant.name}`;
  saveButton.textContent = "Update Plant";
  cancelButton.classList.remove("hidden");
  formSection.scrollIntoView();
}

async function markWatered(plant) {
  try {
    await db.collection("plants").doc(plant.id).update({
      lastWatered: getToday()
    });
    showMessage(`${plant.name} was marked as watered today.`);
    await loadPlants();
  } catch (error) {
    console.log("Oops:", error);
    showMessage(`Could not update ${plant.name}.`, true);
  }
}

async function deletePlant(plant) {
  const sure = confirm(`Are you sure you want to delete ${plant.name}?`);
  if (!sure) {
    return;
  }

  try {
    await db.collection("plants").doc(plant.id).delete();
    if (editingId === plant.id) {
      resetForm();
    }
    showMessage(`${plant.name} was deleted.`);
    await loadPlants();
  } catch (error) {
    console.log("Oops:", error);
    showMessage(`Could not delete ${plant.name}.`, true);
  }
}

function validateSignIn() {
  let isValid = true;
  const email = emailInput.value.trim();

  if (!email.includes("@") || !email.includes(".")) {
    showFieldError(emailInput);
    isValid = false;
  }

  if (passwordInput.value.length < 6) {
    showFieldError(passwordInput);
    isValid = false;
  }

  return isValid;
}

function showSignInError(text) {
  signInError.textContent = text;
  signInError.classList.remove("hidden");
}

function prepareSignIn() {
  clearErrors();
  signInError.classList.add("hidden");
  return validateSignIn();
}

async function handleSignIn(event) {
  event.preventDefault();
  if (!prepareSignIn()) {
    return;
  }

  try {
    await auth.signInWithEmailAndPassword(emailInput.value.trim(), passwordInput.value);
    signInForm.reset();
    showMessage("Welcome back!");
  } catch (error) {
    console.log("Oops:", error);
    showSignInError("Login failed. Check your details.");
  }
}

async function handleCreateAccount() {
  if (!prepareSignIn()) {
    return;
  }

  try {
    await auth.createUserWithEmailAndPassword(emailInput.value.trim(), passwordInput.value);
    signInForm.reset();
    showMessage("Your account was created. Welcome!");
  } catch (error) {
    console.log("Oops:", error);
    showSignInError("Could not create the account. Try a different email or sign in instead.");
  }
}

async function handleSignOut() {
  try {
    await auth.signOut();
    showMessage("You have signed out.");
  } catch (error) {
    console.log("Oops:", error);
    showMessage("Could not sign out. Please try again.", true);
  }
}

function showSignedIn(user) {
  currentUser = user;
  userEmail.textContent = user.email;
  signInSection.classList.add("hidden");
  appArea.classList.remove("hidden");
  mainNav.classList.remove("hidden");
  userInfo.classList.remove("hidden");
  loadPlants();
}

function showSignedOut() {
  currentUser = null;
  plants = [];
  resetForm();
  waterTodayList.textContent = "";
  plantList.textContent = "";
  appArea.classList.add("hidden");
  mainNav.classList.add("hidden");
  userInfo.classList.add("hidden");
  signInSection.classList.remove("hidden");
}

auth.onAuthStateChanged((user) => {
  if (user === null) {
    showSignedOut();
  } else {
    showSignedIn(user);
  }
});

signInForm.addEventListener("submit", handleSignIn);
signInForm.addEventListener("input", hideFieldError);
createAccountButton.addEventListener("click", handleCreateAccount);
signOutButton.addEventListener("click", handleSignOut);

plantForm.addEventListener("submit", savePlant);
plantForm.addEventListener("input", hideFieldError);
cancelButton.addEventListener("click", resetForm);

searchInput.addEventListener("input", showPlantList);
filterSunlight.addEventListener("change", showPlantList);
filterStatus.addEventListener("change", showPlantList);
clearFiltersButton.addEventListener("click", clearFilters);

lastWateredInput.max = getToday();