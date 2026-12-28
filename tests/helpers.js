// The website must work without anything from outside, so everything else is blocked
async function fakeInternet(page) {
  await page.route((url) => url.hostname !== 'localhost', (route) => route.abort());
}

module.exports = { fakeInternet };
