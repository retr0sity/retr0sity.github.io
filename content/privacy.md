---
title: "Privacy"
description: "What my websites count, and how to switch it off."
---

I count visits to my websites, to see which parts people use and what I should improve. There are no cookies, no ads, and I can't see who you are.

## What is counted

- The page you open, and the page you came from
- The buttons you press, and links to other websites
- How long you look at a page
- Your country and roughly your area, your language, the size of your screen, your browser, and the kind of device

What you type is never sent. That includes the messages and keys in Cipher Master, and the user name on the gas station map.

## Where it goes

The numbers are stored by [Umami](https://umami.is/privacy), a service for website statistics, for 6 months. Umami uses your IP address to work out your area and to recognise that several pages belong to the same visit. It doesn't keep the address with the statistics, but it can appear in the technical logs of its servers for a while.

I use this because I have a legitimate interest in knowing what works on my websites.

Speak2Sheet isn't counted at all, because people use it with the names and grades of students.

## Switch it off

<p><button type="button" id="count" hidden>Don't count my visits</button> <span id="count-says" role="status"></span></p>
<noscript><p>Without JavaScript, nothing is counted.</p></noscript>

The button covers all my websites in this browser. Your browser remembers the choice until you clear its data. If your browser sends "Do Not Track" or "Global Privacy Control", you aren't counted either.

Questions, or want something removed? [Write to me](mailto:ioannis.karkalas.cs@gmail.com). You can also complain to the Danish data protection authority, [Datatilsynet](https://www.datatilsynet.dk/english).

<script>
(() => {
  const key = 'umami.disabled', button = document.getElementById('count'), says = document.getElementById('count-says');
  const show = () => {
    const off = localStorage.getItem(key);
    button.textContent = off ? 'Count my visits again' : 'Don\'t count my visits';
    says.textContent = off ? 'Your visits aren\'t counted.' : '';
  };
  try { show(); button.hidden = false; } catch { says.textContent = 'Your browser doesn\'t let this page remember a choice.'; return; }
  button.onclick = () => { if (localStorage.getItem(key)) localStorage.removeItem(key); else localStorage.setItem(key, '1'); show(); location.reload(); };
})();
</script>
