        $(document).ready(function() {
            // A gyakorlatlista edzéstípusonként kerül eltárolásra a JSON betöltése után.
            const exercisesByType = {
                push: [],
                pull: [],
                legs: []
            };
            const workoutTypeLabels = { push: 'Push', pull: 'Pull', legs: 'Legs' };
            let currentType = '';

            // A típusválasztás addig nem használható, amíg a gyakorlatlista be nem töltődött.
            $('input[name="tipus"]').prop('disabled', true);
            $.getJSON('gyakorlatok.json')
                .done(function(exerciseData) {
                    let workoutTypes = ['push', 'pull', 'legs'];
                    // Ellenőrzi, hogy minden típushoz érvényes, nem üres gyakorlatlista érkezett-e.
                    let isValid = exerciseData
                        && typeof exerciseData === 'object'
                        && workoutTypes.every(function(workoutType) {
                            return Array.isArray(exerciseData[workoutType])
                                && exerciseData[workoutType].length > 0
                                && exerciseData[workoutType].every(function(exerciseName) {
                                    return typeof exerciseName === 'string' && exerciseName.trim() !== '';
                                });
                        });
                    if (!isValid) {
                        $('#tipus-seged').text('A gyakorlatlista formátuma érvénytelen.');
                        return;
                    }
                    workoutTypes.forEach(function(workoutType) {
                        exercisesByType[workoutType] = exerciseData[workoutType];
                    });
                    $('input[name="tipus"]').prop('disabled', false);
                })
                .fail(function(jqXHR, status, error) {
                    // Betöltési hiba esetén a részletek a konzolra, az útmutatás az oldalra kerül.
                    console.error('A gyakorlatlista betöltése nem sikerült.', status, error);
                    $('#tipus-seged').text('A gyakorlatlista nem tölthető be. Indítsd az oldalt webszerverről, majd frissítsd!');
                });

            // Megnézi, van-e már kiválasztott gyakorlat vagy kitöltött sorozatmező.
            function hasEnteredExerciseData() {
                return $('.exercise-select').filter(function() {
                    return $(this).val() !== '';
                }).length > 0
                    || $('.exercise-weight, .exercise-reps').filter(function() {
                        return $(this).val() !== '';
                    }).length > 0;
            }

            // Típusváltáskor figyelmeztet, ha az aktuális gyakorlatadatok elvesznének.
            $('input[name="tipus"]').on('change', function() {
                let newType = $(this).val();
                if (currentType && currentType !== newType && hasEnteredExerciseData()) {
                    if (!window.confirm('Az edzéstípus váltása törli a már kiválasztott gyakorlatokat és sorozatokat. Folytatod?')) {
                        $('input[name="tipus"][value="' + currentType + '"]').prop('checked', true);
                        return;
                    }
                }

                currentType = newType;
                $('#hiba-tipus').hide();
                $('#tipus-seged').text(
                    workoutTypeLabels[newType] + ' edzéshez válassz gyakorlatot, majd add meg a sorozatok súlyát és ismétlésszámát.'
                );
                $('#edzes-reszletek').prop('hidden', false);
                $('#gyakorlat-lista').empty().append(createExerciseField(1));
                renumberExercises();
            });

            // Mentés előtt minden kötelező mezőt ellenőriz, és mezőnként jelzi a hibákat.
            $('#submit-btn').click(function(e) {
                e.preventDefault();
                let hasError = false;

                // Az ellenőrizendő mezők és az edzés további kötelező adatai.
                let exerciseFields = $('.exercise-select, .exercise-weight, .exercise-reps');
                let warmupCheckbox = $('#szabalyzat');
                let dateInput = $('#datum');

                // Új ellenőrzés előtt eltávolítja az előző próbálkozás hibajelzéseit.
                $('input, select, .exercise-field').removeClass('error-border');
                warmupCheckbox.parent().removeClass('error-border');
                exerciseFields.removeAttr('aria-invalid');
                dateInput.removeAttr('aria-invalid');
                $('.error-text').hide();

                // A gyakorlatválasztót, a súlyt és az ismétlésszámot külön szabályok szerint vizsgálja.
                exerciseFields.each(function() {
                    let value = $(this).val();
                    let errorMessage = '';
                    if ($(this).hasClass('exercise-select') && !value) {
                        errorMessage = 'Válassz egy gyakorlatot a listából.';
                    } else if ($(this).hasClass('exercise-weight')) {
                        if (value === '') {
                            errorMessage = 'Add meg a sorozat súlyát kilogrammban.';
                        } else if (!this.checkValidity()) {
                            errorMessage = 'A súly nem lehet negatív.';
                        }
                    } else if ($(this).hasClass('exercise-reps')) {
                        if (value === '') {
                            errorMessage = 'Add meg az ismétlésszámot.';
                        } else if (!this.checkValidity()) {
                            errorMessage = 'Az ismétlésszám legalább 1 és egész szám kell legyen.';
                        }
                    }

                    if (errorMessage !== '') {
                        $(this).addClass('error-border');
                        $(this).attr('aria-invalid', 'true');
                        $(this).siblings('.field-error').text(errorMessage).slideDown();
                        hasError = true;
                    }
                });

                if (!$('input[name="tipus"]:checked').val()) {
                    $('#hiba-tipus').fadeIn();
                    hasError = true;
                }

                if (!warmupCheckbox.is(':checked')) {
                    warmupCheckbox.parent().addClass('error-border'); 
                    $('#hiba-check').fadeIn(); // Animáció (felvillanó hibaüzenet)
                    hasError = true;
                }

                if (!dateInput.val() || !dateInput[0].checkValidity()) {
                    $('#hiba-datum').fadeIn();
                    dateInput.addClass('error-border').attr('aria-invalid', 'true');
                    hasError = true;
                }

                if (!hasError) {
                    // A kitöltött űrlapból a napló által használt adatstruktúrát állítja össze.
                    let workout = {
                        date: $('#datum').val(),
                        type: $('input[name="tipus"]:checked').val(),
                        exercises: $('.exercise-field').map(function() {
                            let exercise = $(this);
                            return {
                                name: exercise.find('.exercise-select').val(),
                                sets: exercise.find('.set-field').map(function() {
                                    let set = $(this);
                                    return {
                                        weight: Number(set.find('.exercise-weight').val()),
                                        reps: Number(set.find('.exercise-reps').val())
                                    };
                                }).get()
                            };
                        }).get(),
                        note: $('#jegyzet').val().trim(),
                        warmupDone: warmupCheckbox.is(':checked'),
                        moodColor: $('#hangulatSzin').val(),
                        savedAt: new Date().toISOString()
                    };

                    // A korábbi edzéseket megtartja, az újat hozzáfűzi, majd együtt menti vissza.
                    try {
                        let workoutLog = JSON.parse(localStorage.getItem('pplEdzesnaplo') || '[]');
                        if (!Array.isArray(workoutLog)) {
                            throw new Error('A naplóban tárolt adatok formátuma érvénytelen.');
                        }
                        workoutLog.push(workout);
                        localStorage.setItem('pplEdzesnaplo', JSON.stringify(workoutLog));
                    } catch (error) {
                        console.error('Az edzés naplóba mentése nem sikerült.', error);
                        $('#hiba-mentes').text('Az edzés mentése nem sikerült. Próbáld újra!').fadeIn();
                        return;
                    }

                    // Sikeres mentés után visszajelzést ad és elrejti a kitöltött űrlapot.
                    $('#form-title').text('Edzés sikeresen rögzítve!').css('color', 'green');
                    $('#edzes-form').slideUp();
                }
            });

            // Egy gyakorlat egy sorozatához létrehozza a súly- és ismétlésmezőket.
            function createSetField(exerciseNumber, setNumber) {
                let setElement = $('<div>', { class: 'set-field' });
                let fieldsContainer = $('<div>', { class: 'set-details' });
                $('<span>', {
                    class: 'set-title',
                    text: setNumber + '. sorozat'
                }).appendTo(setElement);

                [
                    {
                        id: 'suly-' + exerciseNumber + '-' + setNumber,
                        className: 'exercise-weight',
                        label: 'Súly (kg)',
                        min: '0',
                        step: 'any',
                        placeholder: 'Pl. 40',
                        error: 'Add meg a sorozat súlyát kilogrammban.'
                    },
                    {
                        id: 'ismetles-' + exerciseNumber + '-' + setNumber,
                        className: 'exercise-reps',
                        label: 'Ismétlés (db)',
                        min: '1',
                        step: '1',
                        placeholder: 'Pl. 10',
                        error: 'Adj meg legalább 1 ismétlést.'
                    }
                ].forEach(function(field) {
                    let fieldContainer = $('<div>', { class: 'exercise-field-data' });
                    let errorId = 'hiba-' + field.id;
                    $('<label>', { for: field.id, text: field.label }).appendTo(fieldContainer);
                    $('<input>', {
                        type: 'number',
                        id: field.id,
                        class: field.className,
                        'aria-describedby': errorId,
                        min: field.min,
                        step: field.step,
                        placeholder: field.placeholder
                    }).appendTo(fieldContainer);
                    $('<span>', {
                        id: errorId,
                        class: 'error-text field-error',
                        role: 'alert',
                        text: field.error
                    }).appendTo(fieldContainer);
                    fieldsContainer.append(fieldContainer);
                });

                setElement.append(fieldsContainer);
                $('<button>', {
                    type: 'button',
                    class: 'btn remove-set-btn delete-btn',
                    text: 'Sorozat törlése'
                }).appendTo(setElement);
                return setElement;
            }

            // Létrehoz egy gyakorlatmezőt, benne választóval és kezdetben egy sorozattal.
            function createExerciseField(exerciseNumber) {
                let exerciseContainer = $('<div>', {
                    class: 'exercise-field',
                    'data-gyakorlat-sorszam': exerciseNumber
                });
                let nameField = $('<div>', { class: 'exercise-field-data' });
                let exerciseId = 'gyakorlat-' + exerciseNumber;
                let selectedType = $('input[name="tipus"]:checked').val();
                $('<label>', {
                    for: exerciseId,
                    text: exerciseNumber + '. gyakorlat'
                }).appendTo(nameField);
                let exerciseSelector = $('<select>', {
                    id: exerciseId,
                    class: 'exercise-select',
                    'aria-describedby': 'hiba-' + exerciseId
                });
                $('<option>', {
                    value: '',
                    text: 'Válassz gyakorlatot...'
                }).appendTo(exerciseSelector);
                exercisesByType[selectedType].forEach(function(exerciseName) {
                    $('<option>', {
                        value: exerciseName,
                        text: exerciseName
                    }).appendTo(exerciseSelector);
                });
                nameField.append(exerciseSelector);
                $('<span>', {
                    id: 'hiba-' + exerciseId,
                    class: 'error-text field-error',
                    role: 'alert',
                    text: 'Válassz egy gyakorlatot a listából.'
                }).appendTo(nameField);
                exerciseContainer.append(nameField);
                $('<p>', {
                    class: 'set-count',
                    text: 'Sorozatok száma: 1'
                }).appendTo(exerciseContainer);
                exerciseContainer.append(
                    $('<div>', { class: 'set-list' }).append(createSetField(exerciseNumber, 1))
                );
                $('<button>', {
                    type: 'button',
                    class: 'btn add-set-btn',
                    text: '+ Sorozat hozzáadása'
                }).appendTo(exerciseContainer);
                $('<button>', {
                    type: 'button',
                    class: 'btn remove-exercise-btn delete-btn',
                    text: 'Gyakorlat törlése'
                }).appendTo(exerciseContainer);
                return exerciseContainer;
            }

            // Letiltja a törlést, ha az utolsó sorozatot vagy gyakorlatot próbálnánk eltávolítani.
            function updateDeleteButtons() {
                let exercises = $('.exercise-field');
                exercises.each(function() {
                    let exercise = $(this);
                    let sets = exercise.find('.set-field');
                    sets.find('.remove-set-btn').prop('disabled', sets.length <= 1);
                });
                exercises.find('.remove-exercise-btn').prop('disabled', exercises.length <= 1);
            }

            // Törlés után újraszámozza a mezőket, címkéket és hibakapcsolatokat,
            // majd frissíti a darabszámot és a törlőgombok állapotát.
            function renumberExercises() {
                $('.exercise-field').each(function(exerciseIndex) {
                    let exerciseNumber = exerciseIndex + 1;
                    let exerciseField = $(this);
                    let exerciseId = 'gyakorlat-' + exerciseNumber;
                    exerciseField.attr('data-gyakorlat-sorszam', exerciseNumber);
                    exerciseField.find('.exercise-select')
                        .attr('id', exerciseId)
                        .attr('aria-describedby', 'hiba-' + exerciseId)
                        .closest('.exercise-field-data')
                        .find('label')
                        .attr('for', exerciseId)
                        .text(exerciseNumber + '. gyakorlat neve');
                    exerciseField.find('.exercise-select')
                        .siblings('.field-error')
                        .attr('id', 'hiba-' + exerciseId);

                    exerciseField.find('.set-field').each(function(setIndex) {
                        let setNumber = setIndex + 1;
                        let setField = $(this);
                        let weightId = 'suly-' + exerciseNumber + '-' + setNumber;
                        let repsId = 'ismetles-' + exerciseNumber + '-' + setNumber;
                        setField.find('.set-title').text(setNumber + '. sorozat');
                        setField.find('.exercise-weight')
                            .attr('id', weightId)
                            .attr('aria-describedby', 'hiba-' + weightId)
                            .closest('.exercise-field-data')
                            .find('label')
                            .attr('for', weightId);
                        setField.find('.exercise-weight')
                            .siblings('.field-error')
                            .attr('id', 'hiba-' + weightId);
                        setField.find('.exercise-reps')
                            .attr('id', repsId)
                            .attr('aria-describedby', 'hiba-' + repsId)
                            .closest('.exercise-field-data')
                            .find('label')
                            .attr('for', repsId);
                        setField.find('.exercise-reps')
                            .siblings('.field-error')
                            .attr('id', 'hiba-' + repsId);
                    });
                    exerciseField.find('.set-count').text(
                        'Sorozatok száma: ' + exerciseField.find('.set-field').length
                    );
                });

                let exerciseCount = $('.exercise-field').length;
                $('#gyakorlat-szam').text(exerciseCount + ' / 6 gyakorlat');
                $('#add-exercise-btn')
                    .prop('disabled', exerciseCount >= 6)
                    .text(exerciseCount >= 6
                        ? 'Elérted a 6 gyakorlatos limitet'
                        : '+ Gyakorlat hozzáadása');
                updateDeleteButtons();
            }

            // Eseménydelegálás: a később létrehozott sorozatok gombjai is működnek.
            $('#gyakorlat-lista').on('click', '.add-set-btn', function() {
                let exerciseField = $(this).closest('.exercise-field');
                let exerciseNumber = exerciseField.attr('data-gyakorlat-sorszam');
                let setList = exerciseField.find('.set-list');
                let setNumber = setList.find('.set-field').length + 1;
                setList.append(createSetField(exerciseNumber, setNumber));
                exerciseField.find('.set-count').text('Sorozatok száma: ' + setNumber);
                updateDeleteButtons();
            });

            $('#gyakorlat-lista').on('click', '.remove-set-btn', function() {
                let exerciseField = $(this).closest('.exercise-field');
                // Minden gyakorlatnál legalább egy sorozatnak meg kell maradnia.
                if (exerciseField.find('.set-field').length <= 1) {
                    return;
                }
                $(this).closest('.set-field').remove();
                renumberExercises();
            });

            $('#gyakorlat-lista').on('click', '.remove-exercise-btn', function() {
                // Az űrlap nem maradhat gyakorlat nélkül.
                if ($('.exercise-field').length <= 1) {
                    return;
                }
                $(this).closest('.exercise-field').remove();
                renumberExercises();
            });

            // Legfeljebb hat gyakorlatot enged hozzáadni az edzéshez.
            $('#add-exercise-btn').click(function() {
                let exerciseCount = $('.exercise-select').length;
                if (exerciseCount >= 6) {
                    return;
                }

                let newExerciseNumber = exerciseCount + 1;
                $('#gyakorlat-lista').append(createExerciseField(newExerciseNumber));
                $('#gyakorlat-szam').text(newExerciseNumber + ' / 6 gyakorlat');

                if (newExerciseNumber === 6) {
                    $('#add-exercise-btn').prop('disabled', true).text('Elérted a 6 gyakorlatos limitet');
                }
                updateDeleteButtons();
            });
        });
