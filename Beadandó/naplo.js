        // Megkeresi a napló és a felhasználói üzenet megjelenítésére szolgáló HTML-elemeket.
        const workoutLogElement = document.getElementById('naplo-edzesek');
        const messageElement = document.getElementById('naplo-uzenet');
        let workouts;

        // Ellenőrzi, hogy a localStorage-ból beolvasott adatok megfelelő felépítésűek-e.
        // Így hibás vagy régi mentés esetén a megjelenítés nem omlik össze.
        function isValidWorkout(workout) {
            return workout
                && typeof workout === 'object'
                && typeof workout.date === 'string'
                && ['push', 'pull', 'legs'].includes(workout.type)
                && (workout.savedAt === undefined || typeof workout.savedAt === 'string')
                && Array.isArray(workout.exercises)
                && workout.exercises.every(function(exercise) {
                    return exercise
                        && typeof exercise.name === 'string'
                        && Array.isArray(exercise.sets)
                        && exercise.sets.every(function(set) {
                            return set
                                    && (typeof set.weight === 'number' || typeof set.weight === 'string')
                                    && (typeof set.reps === 'number' || typeof set.reps === 'string');
                        });
                });
        }

        // Segédfüggvény új HTML-elemek létrehozásához.
        // A szöveget textContent-ként állítja be, ezért ez nem futtat HTML-kódot.
        function createElementWithText(tag, className, text) {
            let element = document.createElement(tag);
            if (className) {
                element.className = className;
            }
            if (text) {
                element.textContent = text;
            }
            return element;
        }

        // A tárolt ISO jellegű dátumból magyarországi dátumformátumot készít.
        function formatDate(date) {
            if (!date) {
                return 'Dátum nincs megadva';
            }
            let parsedDate = new Date(date + 'T00:00:00');
            return Number.isNaN(parsedDate.getTime())
                ? date
                : parsedDate.toLocaleDateString('hu-HU');
        }

        // Egy mentett edzés adatainak HTML-kártyává alakítása.
        function renderWorkout(workout, workoutIndex) {
            let workoutTypes = { push: 'Push', pull: 'Pull', legs: 'Legs' };
            let card = createElementWithText('article', 'workout-card');
            card.appendChild(createElementWithText(
                'h2',
                '',
                formatDate(workout.date) + ' — ' + workoutTypes[workout.type]
            ));

            // Minden gyakorlat külön szekciót, alatta pedig táblázatot kap.
            workout.exercises.forEach(function(exercise, exerciseIndex) {
                let exerciseElement = createElementWithText('section', 'workout-exercise');
                exerciseElement.appendChild(createElementWithText(
                    'h3',
                    '',
                    (exerciseIndex + 1) + '. ' + exercise.name
                ));
                exerciseElement.appendChild(createElementWithText(
                    'p',
                    'set-count',
                    'Sorozatok száma: ' + exercise.sets.length
                ));

                // Táblázatfejléc: sorozat száma, súlya és ismétlésszáma.
                let table = createElementWithText('table', 'workout-sets');
                let tableHead = createElementWithText('thead');
                let headerRow = createElementWithText('tr');
                ['Sorozat', 'Súly', 'Ismétlés'].forEach(function(label) {
                    headerRow.appendChild(createElementWithText('th', '', label));
                });
                tableHead.appendChild(headerRow);
                table.appendChild(tableHead);

                // Minden sorozathoz külön táblázatsor készül.
                let tableBody = createElementWithText('tbody');
                exercise.sets.forEach(function(set, setIndex) {
                    let row = createElementWithText('tr');
                    row.appendChild(createElementWithText('td', '', (setIndex + 1) + '.'));
                    row.appendChild(createElementWithText('td', '', String(set.weight) + ' kg'));
                    row.appendChild(createElementWithText('td', '', String(set.reps) + ' db'));
                    tableBody.appendChild(row);
                });
                table.appendChild(tableBody);
                exerciseElement.appendChild(table);
                card.appendChild(exerciseElement);
            });

            // Az új edzés mentésénél kötelező a bemelegítést bejelölni,
            // ezért a naplóban csak az elvégzett bemelegítést tüntetjük fel.
            if (workout.warmupDone === true) {
                card.appendChild(createElementWithText(
                    'p',
                    'workout-meta',
                    'Bemelegítés: elvégezve'
                ));
            }
            // A hangulatszín és a megjegyzés opcionális adatok.
            if (typeof workout.moodColor === 'string' && /^#[0-9a-f]{6}$/i.test(workout.moodColor)) {
                let colorRow = createElementWithText('p', 'workout-meta', 'Edzés hangulatszíne: ');
                let colorSwatch = createElementWithText('span', 'color-swatch');
                colorSwatch.style.backgroundColor = workout.moodColor;
                colorSwatch.setAttribute('aria-label', workout.moodColor);
                colorRow.appendChild(colorSwatch);
                card.appendChild(colorRow);
            }
            if (workout.note) {
                card.appendChild(createElementWithText('p', 'workout-note', 'Megjegyzés: ' + workout.note));
            }

            // A gomb az edzések rendezett listájában tárolt helyét azonosítja.
            let deleteButton = createElementWithText('button', 'btn delete-btn delete-workout-button', 'Edzés törlése');
            deleteButton.type = 'button';
            deleteButton.dataset.edzesIndex = workoutIndex;
            card.appendChild(deleteButton);
            workoutLogElement.appendChild(card);
        }

        // Újrarajzolja a naplót, és üres lista esetén tájékoztató üzenetet mutat.
        function renderLog(message) {
            workoutLogElement.textContent = '';
            if (workouts.length === 0) {
                messageElement.textContent = message || 'Még nincs mentett edzés. Rögzíts egyet az Új edzés oldalon!';
                return;
            }

            messageElement.textContent = message || '';
            workouts.forEach(renderWorkout);
        }

        // A mentett JSON szöveget visszaalakítja JavaScript tömbbé.
        try {
            workouts = JSON.parse(localStorage.getItem('pplEdzesnaplo') || '[]');
            if (!Array.isArray(workouts) || !workouts.every(isValidWorkout)) {
                throw new Error('A naplóban tárolt adatok formátuma érvénytelen.');
            }
        } catch (error) {
            // Hibás vagy olvashatatlan adatok esetén hibaüzenetet ír ki a konzolra és az oldalra.
            console.error('A napló betöltése nem sikerült.', error);
            workouts = null;
            messageElement.textContent = 'A napló adatai nem tölthetők be.';
            messageElement.classList.add('log-error');
        }

        // A gomb az adott edzést törli a tárolóból, csak sikeres mentés után frissül a felület.
        workoutLogElement.addEventListener('click', function(event) {
            let deleteButton = event.target.closest('.delete-workout-button');
            if (!deleteButton || !workoutLogElement.contains(deleteButton)) {
                return;
            }

            let workoutIndex = Number(deleteButton.dataset.edzesIndex);
            if (!Number.isInteger(workoutIndex) || workoutIndex < 0 || workoutIndex >= workouts.length) {
                return;
            }
            if (!window.confirm('Biztosan törlöd ezt az edzést?')) {
                return;
            }

            let remainingWorkouts = workouts.filter(function(workout, index) {
                return index !== workoutIndex;
            });
            try {
                localStorage.setItem('pplEdzesnaplo', JSON.stringify(remainingWorkouts));
            } catch (error) {
                console.error('Az edzés törlése nem sikerült.', error);
                messageElement.textContent = 'Az edzést nem sikerült törölni. Próbáld újra!';
                messageElement.classList.add('log-error');
                return;
            }

            workouts = remainingWorkouts;
            messageElement.classList.remove('log-error');
            renderLog('Az edzés törölve.');
        });

        // Sikeres betöltés esetén a legújabb mentések kerülnek előre.
        if (workouts) {
            workouts.sort(function(a, b) {
                return (b.savedAt || b.date).localeCompare(a.savedAt || a.date);
            });
            renderLog();
        }
