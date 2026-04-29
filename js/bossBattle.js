(function() {
    'use strict';

    var BossBattle = {
        isActive: false,
        boss: null,
        bossHealth: 10,
        bossMaxHealth: 10,
        bossDistance: 500,
        nextBossDistance: 0,
        bossSpeed: 0.8,
        attackCooldown: 0,
        bossUIText: null,
        bossHealthBar: null,
        bossHealthBarBg: null,
        attackHint: null,
        lastSwipeTime: 0,
        bossDefeated: false,
        comboCount: 0,
        lastHitTime: 0,
        warningShown: false,
        warningTime: 0,
        isInitialized: false
    };

    var BOSS_TRIGGER_INTERVAL = 400000;
    var METERS_TO_INTERNAL = 200;
    var BOSS_MAX_HEALTH = 10;
    var BOSS_CHASE_SPEED = 0.8;
    var ATTACK_COOLDOWN = 15;
    var COMBO_WINDOW = 30;
    var WARNING_DISTANCE = 300000;
    var SWIPE_THRESHOLD = 40;

    function safeExecute(fn, context) {
        try {
            return fn.call(context);
        } catch (e) {
            console.error('BossBattle Error:', e);
            return null;
        }
    }

    function createGorillaBoss() {
        return safeExecute(function() {
            var bossGroup = new THREE.Object3D();
            bossGroup.name = 'gorillaBoss';

            var bodyGeo = new THREE.BoxGeometry(4, 5, 3);
            var bodyMat = new THREE.MeshLambertMaterial({ color: 0x4a3728 });
            var body = new THREE.Mesh(bodyGeo, bodyMat);
            body.position.y = 3;
            bossGroup.add(body);

            var headGeo = new THREE.BoxGeometry(3, 3, 2.5);
            var head = new THREE.Mesh(headGeo, bodyMat);
            head.position.set(0, 6.5, 0.5);
            bossGroup.add(head);

            var eyeGeo = new THREE.SphereGeometry(0.4, 8, 8);
            var eyeMat = new THREE.MeshLambertMaterial({ color: 0xff0000 });
            var leftEye = new THREE.Mesh(eyeGeo, eyeMat);
            leftEye.position.set(-0.7, 7, 1.8);
            bossGroup.add(leftEye);
            var rightEye = new THREE.Mesh(eyeGeo, eyeMat);
            rightEye.position.set(0.7, 7, 1.8);
            bossGroup.add(rightEye);

            var armGeo = new THREE.BoxGeometry(1.2, 5, 1.2);
            var leftArm = new THREE.Mesh(armGeo, bodyMat);
            leftArm.position.set(-2.8, 2.5, 0);
            leftArm.rotation.z = 0.3;
            bossGroup.add(leftArm);

            var rightArm = new THREE.Mesh(armGeo, bodyMat);
            rightArm.position.set(2.8, 2.5, 0);
            rightArm.rotation.z = -0.3;
            bossGroup.add(rightArm);

            var legGeo = new THREE.BoxGeometry(1.5, 3, 1.5);
            var leftLeg = new THREE.Mesh(legGeo, bodyMat);
            leftLeg.position.set(-1.2, -1, 0);
            bossGroup.add(leftLeg);
            var rightLeg = new THREE.Mesh(legGeo, bodyMat);
            rightLeg.position.set(1.2, -1, 0);
            bossGroup.add(rightLeg);

            bossGroup.userData = {
                type: 'boss',
                animationTime: 0,
                isAttacking: false,
                attackPhase: 0
            };

            return bossGroup;
        });
    }

    function createBossUI(stage) {
        safeExecute(function() {
            if (!stage) return;

            var container = stage;

            BossBattle.bossHealthBarBg = new createjs.Shape();
            BossBattle.bossHealthBarBg.graphics.beginFill('#000000')
                .drawRect(0, 0, 300, 25);
            BossBattle.bossHealthBarBg.x = window.innerWidth / 2 - 150;
            BossBattle.bossHealthBarBg.y = 60;
            BossBattle.bossHealthBarBg.visible = false;
            container.addChild(BossBattle.bossHealthBarBg);

            BossBattle.bossHealthBar = new createjs.Shape();
            BossBattle.bossHealthBar.graphics.beginFill('#ff4444')
                .drawRect(0, 0, 300, 25);
            BossBattle.bossHealthBar.x = window.innerWidth / 2 - 150;
            BossBattle.bossHealthBar.y = 60;
            BossBattle.bossHealthBar.visible = false;
            container.addChild(BossBattle.bossHealthBar);

            BossBattle.bossUIText = new createjs.Text('BOSS: GORILLA', '20px Arial', '#ff0000');
            BossBattle.bossUIText.x = window.innerWidth / 2;
            BossBattle.bossUIText.y = 30;
            BossBattle.bossUIText.textAlign = 'center';
            BossBattle.bossUIText.visible = false;
            container.addChild(BossBattle.bossUIText);

            BossBattle.attackHint = new createjs.Text('SWIPE UP TO ATTACK!', '24px Arial', '#ffff00');
            BossBattle.attackHint.x = window.innerWidth / 2;
            BossBattle.attackHint.y = window.innerHeight / 2 - 50;
            BossBattle.attackHint.textAlign = 'center';
            BossBattle.attackHint.visible = false;
            container.addChild(BossBattle.attackHint);
        });
    }

    function showBossUI() {
        safeExecute(function() {
            if (BossBattle.bossHealthBarBg) BossBattle.bossHealthBarBg.visible = true;
            if (BossBattle.bossHealthBar) BossBattle.bossHealthBar.visible = true;
            if (BossBattle.bossUIText) BossBattle.bossUIText.visible = true;
            if (BossBattle.attackHint) BossBattle.attackHint.visible = true;
        });
    }

    function hideBossUI() {
        safeExecute(function() {
            if (BossBattle.bossHealthBarBg) BossBattle.bossHealthBarBg.visible = false;
            if (BossBattle.bossHealthBar) BossBattle.bossHealthBar.visible = false;
            if (BossBattle.bossUIText) BossBattle.bossUIText.visible = false;
            if (BossBattle.attackHint) BossBattle.attackHint.visible = false;
        });
    }

    function updateHealthBar() {
        safeExecute(function() {
            if (BossBattle.bossHealthBar) {
                var healthPercent = BossBattle.bossHealth / BossBattle.bossMaxHealth;
                BossBattle.bossHealthBar.scaleX = healthPercent;
                
                if (healthPercent > 0.5) {
                    BossBattle.bossHealthBar.graphics.clear().beginFill('#44ff44').drawRect(0, 0, 300, 25);
                } else if (healthPercent > 0.25) {
                    BossBattle.bossHealthBar.graphics.clear().beginFill('#ffff44').drawRect(0, 0, 300, 25);
                } else {
                    BossBattle.bossHealthBar.graphics.clear().beginFill('#ff4444').drawRect(0, 0, 300, 25);
                }
            }
            if (BossBattle.bossUIText) {
                BossBattle.bossUIText.text = 'BOSS: GORILLA - HP: ' + BossBattle.bossHealth + '/' + BossBattle.bossMaxHealth;
            }
        });
    }

    function createHitEffect(scene, position) {
        return safeExecute(function() {
            if (!scene || !position) return null;

            var effectGroup = new THREE.Object3D();
            
            var particleGeo = new THREE.SphereGeometry(0.3, 8, 8);
            var particleMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });
            
            for (var i = 0; i < 10; i++) {
                var particle = new THREE.Mesh(particleGeo, particleMat);
                particle.position.set(
                    (Math.random() - 0.5) * 3,
                    (Math.random() - 0.5) * 3,
                    (Math.random() - 0.5) * 3
                );
                particle.userData = {
                    velocity: new THREE.Vector3(
                        (Math.random() - 0.5) * 0.3,
                        Math.random() * 0.3,
                        (Math.random() - 0.5) * 0.3
                    ),
                    life: 30
                };
                effectGroup.add(particle);
            }
            
            effectGroup.position.copy(position);
            effectGroup.name = 'hitEffect';
            
            return effectGroup;
        });
    }

    function spawnBoss(game) {
        safeExecute(function() {
            if (!game || !game.scene3D || BossBattle.isActive) return;

            console.log('BOSS BATTLE STARTING!');

            BossBattle.isActive = true;
            BossBattle.bossDefeated = false;
            BossBattle.bossHealth = BOSS_MAX_HEALTH;
            BossBattle.bossMaxHealth = BOSS_MAX_HEALTH;
            BossBattle.bossDistance = 800;
            BossBattle.comboCount = 0;
            BossBattle.warningShown = false;
            BossBattle.attackCooldown = 0;

            BossBattle.boss = createGorillaBoss();
            if (!BossBattle.boss) return;
            
            if (game.player) {
                BossBattle.boss.position.copy(game.player.position);
                BossBattle.boss.position.z -= BossBattle.bossDistance;
            } else {
                BossBattle.boss.position.set(0, 0, -800);
            }

            game.scene3D.add(BossBattle.boss);

            if (game.stage) {
                createBossUI(game.stage);
                showBossUI();
                updateHealthBar();
            }

            try {
                if (typeof GEMIOLI !== 'undefined' && GEMIOLI.SoundLoader) {
                    GEMIOLI.SoundLoader.load('boss_appear').play();
                }
            } catch (e) {
                console.log('Boss sound not available');
            }
        });
    }

    function hitBoss(game) {
        safeExecute(function() {
            if (!BossBattle.isActive || !BossBattle.boss || BossBattle.attackCooldown > 0) return;
            if (!game) return;

            var currentTime = Date.now();
            
            if (currentTime - BossBattle.lastHitTime < COMBO_WINDOW * 16) {
                BossBattle.comboCount++;
            } else {
                BossBattle.comboCount = 1;
            }
            BossBattle.lastHitTime = currentTime;

            var damage = 1 + Math.floor(BossBattle.comboCount / 3);
            BossBattle.bossHealth -= damage;
            BossBattle.attackCooldown = ATTACK_COOLDOWN;

            if (BossBattle.boss && game.scene3D) {
                var effect = createHitEffect(game.scene3D, BossBattle.boss.position);
                if (effect) {
                    game.scene3D.add(effect);
                }
            }

            if (BossBattle.comboCount > 1 && BossBattle.bossUIText) {
                BossBattle.bossUIText.text = 'COMBO x' + BossBattle.comboCount + '! - HP: ' + BossBattle.bossHealth + '/' + BossBattle.bossMaxHealth;
            }

            updateHealthBar();

            try {
                if (typeof GEMIOLI !== 'undefined' && GEMIOLI.SoundLoader) {
                    GEMIOLI.SoundLoader.load('hit').play();
                }
            } catch (e) {}

            if (BossBattle.bossHealth <= 0) {
                defeatBoss(game);
            }
        });
    }

    function defeatBoss(game) {
        safeExecute(function() {
            console.log('BOSS DEFEATED!');
            BossBattle.bossDefeated = true;
            BossBattle.isActive = false;

            if (BossBattle.boss && game && game.scene3D) {
                var deathEffect = createHitEffect(game.scene3D, BossBattle.boss.position);
                if (deathEffect) {
                    deathEffect.scale.set(2, 2, 2);
                    game.scene3D.add(deathEffect);
                }
                
                game.scene3D.remove(BossBattle.boss);
                BossBattle.boss = null;
            }

            hideBossUI();

            BossBattle.nextBossDistance += BOSS_TRIGGER_INTERVAL;

            try {
                if (typeof GEMIOLI !== 'undefined' && GEMIOLI.SoundLoader) {
                    GEMIOLI.SoundLoader.load('boss_defeated').play();
                }
            } catch (e) {}

            showVictoryText(game);
        });
    }

    function showVictoryText(game) {
        safeExecute(function() {
            if (!game || !game.stage) return;
            
            var victoryText = new createjs.Text('BOSS DEFEATED! +' + (BossBattle.comboCount * 100) + ' BONUS!', '30px Arial', '#00ff00');
            victoryText.x = window.innerWidth / 2;
            victoryText.y = window.innerHeight / 2;
            victoryText.textAlign = 'center';
            victoryText.alpha = 1;
            game.stage.addChild(victoryText);

            var startTime = Date.now();
            var fadeOut = function() {
                try {
                    var elapsed = Date.now() - startTime;
                    if (elapsed < 2000) {
                        victoryText.alpha = 1 - (elapsed / 2000);
                        victoryText.y -= 1;
                        requestAnimationFrame(fadeOut);
                    } else if (game && game.stage) {
                        game.stage.removeChild(victoryText);
                    }
                } catch (e) {
                    console.error('Victory text error:', e);
                }
            };
            fadeOut();
        });
    }

    function playerCaughtByBoss(game) {
        safeExecute(function() {
            if (!BossBattle.isActive) return;

            console.log('PLAYER CAUGHT BY BOSS!');
            
            if (game && game.player) {
                game.player.dead = true;
                game.deadTimer = 1;
                
                try {
                    if (typeof GEMIOLI !== 'undefined' && GEMIOLI.SoundLoader) {
                        GEMIOLI.SoundLoader.load(game.player.male ? 'fall_m' : 'fall_f').play();
                    }
                } catch (e) {}
            }

            BossBattle.isActive = false;
            hideBossUI();

            if (BossBattle.boss && game && game.scene3D) {
                game.scene3D.remove(BossBattle.boss);
                BossBattle.boss = null;
            }
        });
    }

    function updateBossAnimation(deltaTime) {
        safeExecute(function() {
            if (!BossBattle.boss) return;

            var userData = BossBattle.boss.userData;
            userData.animationTime += deltaTime;

            var leftArm = BossBattle.boss.children[4];
            var rightArm = BossBattle.boss.children[5];
            
            if (leftArm && rightArm) {
                var swingAmount = Math.sin(userData.animationTime * 0.1) * 0.3;
                leftArm.rotation.z = 0.3 + swingAmount;
                rightArm.rotation.z = -0.3 - swingAmount;
            }

            if (BossBattle.attackCooldown > ATTACK_COOLDOWN - 10 && BossBattle.boss) {
                BossBattle.boss.scale.set(
                    1 + Math.sin(BossBattle.attackCooldown * 0.5) * 0.1,
                    1 + Math.sin(BossBattle.attackCooldown * 0.5) * 0.1,
                    1 + Math.sin(BossBattle.attackCooldown * 0.5) * 0.1
                );
            } else if (BossBattle.boss) {
                BossBattle.boss.scale.set(1, 1, 1);
            }
        });
    }

    function showWarning(game) {
        safeExecute(function() {
            if (!game || !game.stage || BossBattle.warningShown) return;
            
            BossBattle.warningShown = true;
            
            var warningText = new createjs.Text('WARNING! BOSS APPROACHING!', '36px Arial', '#ff0000');
            warningText.x = window.innerWidth / 2;
            warningText.y = window.innerHeight / 2;
            warningText.textAlign = 'center';
            warningText.alpha = 0;
            game.stage.addChild(warningText);

            var startTime = Date.now();
            var flashWarning = function() {
                try {
                    var elapsed = Date.now() - startTime;
                    if (elapsed < 3000) {
                        warningText.alpha = Math.abs(Math.sin(elapsed * 0.01));
                        requestAnimationFrame(flashWarning);
                    } else if (game && game.stage) {
                        game.stage.removeChild(warningText);
                    }
                } catch (e) {
                    console.error('Warning text error:', e);
                }
            };
            flashWarning();
        });
    }

    var originalUpdate;
    var originalPrepend;

    function getCurrentGame() {
        try {
            if (typeof GEMIOLI !== 'undefined' && GEMIOLI.Application && GEMIOLI.Application.currentState) {
                return GEMIOLI.Application.currentState;
            }
        } catch (e) {}
        return null;
    }

    function extendGame() {
        safeExecute(function() {
            if (typeof GEMIOLI === 'undefined' || !GEMIOLI.Play) {
                setTimeout(extendGame, 100);
                return;
            }

            if (BossBattle.isInitialized) {
                return;
            }
            BossBattle.isInitialized = true;

            console.log('Boss Battle Extension loaded!');

            if (GEMIOLI.Play.prototype.prepend && !originalPrepend) {
                originalPrepend = GEMIOLI.Play.prototype.prepend;
                GEMIOLI.Play.prototype.prepend = function() {
                    var result = null;
                    try {
                        result = originalPrepend.apply(this, arguments);
                    } catch (e) {
                        console.error('Original prepend error:', e);
                    }
                    
                    try {
                        BossBattle.isActive = false;
                        BossBattle.boss = null;
                        BossBattle.nextBossDistance = 0;
                        BossBattle.bossDefeated = false;
                        BossBattle.warningShown = false;
                        BossBattle.comboCount = 0;
                        BossBattle.attackCooldown = 0;
                        
                        hideBossUI();
                    } catch (e) {
                        console.error('BossBattle prepend reset error:', e);
                    }
                    
                    return result;
                };
            }

            if (GEMIOLI.Play.prototype.update && !originalUpdate) {
                originalUpdate = GEMIOLI.Play.prototype.update;
                GEMIOLI.Play.prototype.update = function(deltaTime, timeScale) {
                    var game = this;
                    
                    try {
                        var player = game.player;
                        var distance = game.distance || 0;
                        var playerSpeed = game.playerSpeed || 0;

                        if (!BossBattle.isActive && !BossBattle.bossDefeated) {
                            var distanceToNextBoss = BossBattle.nextBossDistance - distance;
                            
                            if (distanceToNextBoss < WARNING_DISTANCE && distanceToNextBoss > 0 && !BossBattle.warningShown && BossBattle.nextBossDistance > 0) {
                                showWarning(game);
                            }
                            
                            if (distance >= BossBattle.nextBossDistance && player && !player.dead) {
                                spawnBoss(game);
                            }
                        }

                        if (BossBattle.isActive && BossBattle.boss && player && !player.dead) {
                            var chaseSpeed = playerSpeed * BOSS_CHASE_SPEED;
                            
                            if (BossBattle.bossDistance > 100) {
                                BossBattle.bossDistance -= chaseSpeed * 0.5;
                            }
                            
                            if (BossBattle.attackCooldown > 0) {
                                BossBattle.attackCooldown--;
                            }

                            if (BossBattle.boss) {
                                BossBattle.boss.position.copy(player.position);
                                BossBattle.boss.position.z -= BossBattle.bossDistance;
                                BossBattle.boss.position.y = 0;
                            }

                            updateBossAnimation(deltaTime);

                            if (BossBattle.bossDistance < 30) {
                                playerCaughtByBoss(game);
                            }

                            if (BossBattle.attackHint) {
                                if (BossBattle.attackCooldown > 0) {
                                    BossBattle.attackHint.visible = false;
                                } else {
                                    BossBattle.attackHint.visible = true;
                                    BossBattle.attackHint.alpha = 0.5 + Math.sin(Date.now() * 0.01) * 0.5;
                                }
                            }
                        }

                        if (game.scene3D) {
                            var effectsToRemove = [];
                            for (var i = 0; i < game.scene3D.children.length; i++) {
                                var child = game.scene3D.children[i];
                                if (child && child.name === 'hitEffect') {
                                    var allDead = true;
                                    for (var j = 0; j < child.children.length; j++) {
                                        var particle = child.children[j];
                                        if (particle && particle.userData && particle.userData.life > 0) {
                                            particle.position.add(particle.userData.velocity);
                                            particle.userData.velocity.y -= 0.01;
                                            particle.userData.life--;
                                            particle.scale.set(
                                                particle.userData.life / 30,
                                                particle.userData.life / 30,
                                                particle.userData.life / 30
                                            );
                                            allDead = false;
                                        }
                                    }
                                    if (allDead) {
                                        effectsToRemove.push(child);
                                    }
                                }
                            }
                            for (var i = 0; i < effectsToRemove.length; i++) {
                                game.scene3D.remove(effectsToRemove[i]);
                            }
                        }
                    } catch (e) {
                        console.error('BossBattle update error:', e);
                    }

                    try {
                        return originalUpdate.apply(this, arguments);
                    } catch (e) {
                        console.error('Original update error:', e);
                        throw e;
                    }
                };
            }

            var checkInput = function() {
                try {
                    if (BossBattle.isActive) {
                        if (typeof window !== 'undefined' && window.bossAttackPending) {
                            var currentGame = getCurrentGame();
                            if (currentGame) {
                                hitBoss(currentGame);
                            }
                            window.bossAttackPending = false;
                        }
                    }
                } catch (e) {
                    console.error('Check input error:', e);
                }
                requestAnimationFrame(checkInput);
            };
            checkInput();
        });
    }

    var touchState = {
        startX: 0,
        startY: 0,
        isTracking: false
    };

    document.addEventListener('keydown', function(e) {
        safeExecute(function() {
            if (BossBattle.isActive) {
                if (e.keyCode === 38 || e.keyCode === 87) {
                    window.bossAttackPending = true;
                }
            }
        });
    }, false);

    document.addEventListener('touchstart', function(e) {
        safeExecute(function() {
            if (e.touches && e.touches.length > 0) {
                touchState.startX = e.touches[0].clientX;
                touchState.startY = e.touches[0].clientY;
                touchState.isTracking = true;
            }
        });
    }, { passive: true });

    document.addEventListener('touchmove', function(e) {
    }, { passive: true });

    document.addEventListener('touchend', function(e) {
        safeExecute(function() {
            if (!touchState.isTracking) return;
            if (!BossBattle.isActive) {
                touchState.isTracking = false;
                return;
            }
            
            if (e.changedTouches && e.changedTouches.length > 0) {
                var endX = e.changedTouches[0].clientX;
                var endY = e.changedTouches[0].clientY;
                
                var deltaX = endX - touchState.startX;
                var deltaY = endY - touchState.startY;
                
                var absDeltaX = Math.abs(deltaX);
                var absDeltaY = Math.abs(deltaY);
                
                if (absDeltaX < SWIPE_THRESHOLD && absDeltaY < SWIPE_THRESHOLD) {
                    touchState.isTracking = false;
                    return;
                }
                
                if (absDeltaY > absDeltaX) {
                    if (deltaY < -SWIPE_THRESHOLD) {
                        window.bossAttackPending = true;
                    }
                }
            }
            
            touchState.isTracking = false;
        });
    }, { passive: true });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', extendGame);
    } else {
        extendGame();
    }

    window.BossBattle = BossBattle;

})();
