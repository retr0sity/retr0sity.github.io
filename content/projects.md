---
title: "Projects"
---
{{< rawhtml >}}
<div id="projects-container" style="width: 100vw; position: relative; left: 50%; right: 50%; margin-left: -50vw; margin-right: -50vw;">
<iframe src="/github-projects.html" 
id="projects-iframe"
width="100%" 
height="600" 
style="border: none; display: block;">
</iframe>
</div>
<script>
// The list reports its height, so that only the page itself needs a scrollbar
window.addEventListener('message', function(event) {
const frame = document.getElementById('projects-iframe');
if (event.source === frame.contentWindow && event.data && event.data.height) {
frame.style.height = event.data.height + 'px';
    }
  });
</script>
{{< /rawhtml >}}