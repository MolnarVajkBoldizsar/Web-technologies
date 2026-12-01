document.addEventListener('DOMContentLoaded', function() {
    var guideElement = document.getElementById('ajax-utmutato');
    if (!guideElement) {
        return;
    }

    fetch('hasznalati-utmutato.html')
        .then(function(response) {
            if (!response.ok) {
                throw new Error('HTTP ' + response.status);
            }
            return response.text();
        })
        .then(function(content) {
            guideElement.innerHTML = content;
        })
        .catch(function(error) {
            console.error('Az útmutató betöltése nem sikerült.', error);
            guideElement.textContent = 'Az útmutató nem tölthető be. Indítsd az oldalt webszerverről, majd frissítsd!';
            guideElement.classList.add('ajax-error');
        });
});
