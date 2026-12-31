const say = () => { document.querySelector('p').textContent = decodeURIComponent(location.hash.slice(1)); };
say(); window.addEventListener('hashchange', say);
