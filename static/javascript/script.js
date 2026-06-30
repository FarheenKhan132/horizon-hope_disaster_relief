// Heading rotation functionality
document.addEventListener("DOMContentLoaded", function () {
    let headings = document.querySelectorAll(".hero-content h2");
    let index = 0;
  
    function showNextHeading() {
        // Remove 'active' class from all h2
        headings.forEach(h2 => h2.classList.remove("active"));
  
        // Add 'active' class to the current index
        headings[index].classList.add("active");
  
        // Move to the next heading, loop back if at the end
        index = (index + 1) % headings.length;
    }
  
    // Show first heading immediately
    showNextHeading();
  
    // Change heading every 3 seconds
    setInterval(showNextHeading, 3000);
});

// ... existing code ...  