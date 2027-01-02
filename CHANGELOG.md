# Changelog

## [4.12.0](https://github.com/Supplement-Bacon/.github/compare/v4.11.0...v4.12.0) (2027-01-02)


### Features

* **synthetics-gate:** gate promotions on the latest test results ([bd68730](https://github.com/Supplement-Bacon/.github/commit/bd68730c3af727ba8ec2ad61f18b3172e7ac37be))
* **synthetics-gate:** la porte de release lit les résultats au lieu de rejouer les tests ([886dc0d](https://github.com/Supplement-Bacon/.github/commit/886dc0d7b0fd7a331d784a732f6690666bc23b8f))


### Bug fixes

* **synthetics-gate:** fail on a cancelled deployment and warn when none is checked ([cabf279](https://github.com/Supplement-Bacon/.github/commit/cabf279fa4b3f8e6f31f5fe5ec58e17d4e81e533))

## [4.11.0](https://github.com/Supplement-Bacon/.github/compare/v4.10.0...v4.11.0) (2026-12-26)


### Features

* **clever:** deploy only the monorepo apps whose inputs changed ([7a0cda4](https://github.com/Supplement-Bacon/.github/commit/7a0cda4728802274b7e639bbf94471a69a5f929c))
* **monorepo:** déploiement sélectif des apps, app_folder et synthetics par service ([7c2a01c](https://github.com/Supplement-Bacon/.github/commit/7c2a01cfbe846052a678d9993e36f496298fdf05))
* **monorepo:** run the PHP workflows in an app folder and filter Clever Synthetics by service ([0e0602d](https://github.com/Supplement-Bacon/.github/commit/0e0602d08c9f4e5c7fd568be6f0cdfd3ba0fdd1e))


### Bug fixes

* **clever:** wire ref end to end and harden the targets calculation ([a8f707a](https://github.com/Supplement-Bacon/.github/commit/a8f707a4cc358758c22a2007937eac2449dd3edf))

## [4.10.0](https://github.com/Supplement-Bacon/.github/compare/v4.9.0...v4.10.0) (2026-12-25)


### Features

* **runners:** let every CI workflow take a runner input ([d3862eb](https://github.com/Supplement-Bacon/.github/commit/d3862eb301f07442d354f04ad70cae0b6ef6be1c))
* **runners:** run the CI workflows on the caller's CI_RUNNER variable ([a11370f](https://github.com/Supplement-Bacon/.github/commit/a11370f10845c4acad16507e28adf088d7603f08))
* **runners:** run the CI workflows on the caller's CI_RUNNER variable ([91025cb](https://github.com/Supplement-Bacon/.github/commit/91025cb8e5f78d10cc1dbd2c3982cc166ba10cec))

## [4.9.0](https://github.com/Supplement-Bacon/.github/compare/v4.8.1...v4.9.0) (2026-12-24)


### Features

* **synthetics:** skip tests tagged phase:deferred ([82cf5ba](https://github.com/Supplement-Bacon/.github/commit/82cf5ba9f3dfa7beaf0b16e3aae3719d1d4fc6d1))
* **synthetics:** skip tests tagged phase:deferred ([5f7d54c](https://github.com/Supplement-Bacon/.github/commit/5f7d54cbfd7c15f8c6284b0e2f5b620818c16495))

## [4.8.1](https://github.com/Supplement-Bacon/.github/compare/v4.8.0...v4.8.1) (2026-12-22)


### Bug fixes

* **synthetics:** fail the job when a test cannot be triggered or found ([1cb01c1](https://github.com/Supplement-Bacon/.github/commit/1cb01c1ff437be79f8f4d41b1e8f4b062da2741f))

## [4.8.0](https://github.com/Supplement-Bacon/.github/compare/v4.7.1...v4.8.0) (2026-12-01)


### Features

* **spec-coverage:** check that a repository's tests cite the spec identifiers it owns ([468e297](https://github.com/Supplement-Bacon/.github/commit/468e2973d1f52d87e3fe32d2313a5dc5a4b13662))
* **spec-coverage:** vérifier que les tests citent les identifiants de spec ([c375477](https://github.com/Supplement-Bacon/.github/commit/c375477d24a472cd5257078d2cb913ecbe5437c5))


### Bug fixes

* **spec-coverage:** never follow symbolic links, and keep the checkout token out of .git ([43f91ae](https://github.com/Supplement-Bacon/.github/commit/43f91ae06ac3e87e7231fae1d8b77f0a88ac895e))


### Documentation

* **spec-coverage:** keep the documentation generic, without any project's identifiers ([1ef9b89](https://github.com/Supplement-Bacon/.github/commit/1ef9b89b7fd33781db67f8f1ce1969e99e171041))
* **synthetics:** the APIs call the workflow on their promotion pull request too ([024c704](https://github.com/Supplement-Bacon/.github/commit/024c7047d83df1c77340e8ccd6a372c5855e5c9f))

## [4.7.1](https://github.com/Supplement-Bacon/.github/compare/v4.7.0...v4.7.1) (2026-11-30)


### Bug fixes

* **synthetics:** run a repository's tests one after the other ([e9f895f](https://github.com/Supplement-Bacon/.github/commit/e9f895febbcfc6b825a9972d696a7681fe1887be))
* **synthetics:** run a repository's tests one after the other ([35a3172](https://github.com/Supplement-Bacon/.github/commit/35a317258089bf351a184b8bc4983318bb69d82a))

## [4.7.0](https://github.com/Supplement-Bacon/.github/compare/v4.6.0...v4.7.0) (2026-11-30)


### Features

* **synthetics:** add a workflow running a repository's Synthetics tests ([7745275](https://github.com/Supplement-Bacon/.github/commit/7745275ab4b28b7340d9c18f0c2c0ab8af9f26b9))
* **synthetics:** reusable workflow running a repository's Synthetics tests ([f58760f](https://github.com/Supplement-Bacon/.github/commit/f58760fae98237453afa370e6f9a5f1fc5dad8e5))

## [4.6.0](https://github.com/Supplement-Bacon/.github/compare/v4.5.0...v4.6.0) (2026-11-26)


### Features

* **phpunit:** add a runner input to choose the test job's runner ([57bb452](https://github.com/Supplement-Bacon/.github/commit/57bb452721a40ae6f10d043fb0f39763bff8f980))
* **phpunit:** add a runner input to choose the test job's runner ([8a38f5f](https://github.com/Supplement-Bacon/.github/commit/8a38f5f65bb6cc127d13436c72d91339b19533a8))

## [4.5.0](https://github.com/Supplement-Bacon/.github/compare/v4.4.0...v4.5.0) (2026-11-18)


### Features

* **laravel-pint:** add a fix input to only check formatting on pull requests ([70ac871](https://github.com/Supplement-Bacon/.github/commit/70ac871b0048aad9d58d73f757003842269eb6e4))
* **laravel-pint:** add a fix input to only check formatting on pull requests ([f853c30](https://github.com/Supplement-Bacon/.github/commit/f853c30264ce1387b4f477ddb7ca9cbe175aeaf8))

## [4.4.0](https://github.com/Supplement-Bacon/.github/compare/v4.3.0...v4.4.0) (2026-11-17)


### Features

* **clever:** run the Datadog Synthetics checks after a deployment ([8a9ee23](https://github.com/Supplement-Bacon/.github/commit/8a9ee23db8d89a23d9cd9cdf6fa3f4e494c766e1))
* **clever:** tests Synthetics Datadog après déploiement ([0aa9723](https://github.com/Supplement-Bacon/.github/commit/0aa9723f8ab09e18275360cff1b722fe4845bc78))

## [4.3.0](https://github.com/Supplement-Bacon/.github/compare/v4.2.2...v4.3.0) (2026-11-17)


### Features

* **setup-php:** extension opentelemetry installée par défaut ([91e02ee](https://github.com/Supplement-Bacon/.github/commit/91e02eed4ea2243ec31c4cc3b8a9c74fcdc2ee28))
* **setup-php:** install the opentelemetry extension by default ([b1a522b](https://github.com/Supplement-Bacon/.github/commit/b1a522be49a25463f430b82de45c85bd9211c3d4))

## [4.2.2](https://github.com/Supplement-Bacon/.github/compare/v4.2.1...v4.2.2) (2026-11-15)


### Bug fixes

* **datadog:** never fail on a coverage upload, expose the key to uploads only ([f7e8210](https://github.com/Supplement-Bacon/.github/commit/f7e8210fe3e92ba2c0d6c4eb0ada876260461530))
* **datadog:** never fail on a coverage upload, expose the key to uploads only ([0346585](https://github.com/Supplement-Bacon/.github/commit/0346585015a61a013f240548017173ffa71f3e3e))


### CI

* **sonarqube:** remove the deprecated sonarqube workflow ([fc3c6f2](https://github.com/Supplement-Bacon/.github/commit/fc3c6f2ee0a7d1969fadddc3478fc72e00398e00))
* **sonarqube:** remove the deprecated sonarqube workflow ([48b1ffd](https://github.com/Supplement-Bacon/.github/commit/48b1ffdee29ca097059423dcb66535320a33ffea))

## [4.2.1](https://github.com/Supplement-Bacon/.github/compare/v4.2.0...v4.2.1) (2026-11-15)


### Performance

* **phpunit:** drop the base-branch coverage job ([97fc0a0](https://github.com/Supplement-Bacon/.github/commit/97fc0a0b1d91a3666d53730b272d0ce99aa36b85))
* **phpunit:** drop the base-branch coverage job ([f3929c5](https://github.com/Supplement-Bacon/.github/commit/f3929c5e322de2f5185c499f1101b4b0c14f1e10))

## [4.2.0](https://github.com/Supplement-Bacon/.github/compare/v4.1.0...v4.2.0) (2026-11-15)


### Features

* **coverage:** add a Datadog Code Coverage workflow ([bbccdbd](https://github.com/Supplement-Bacon/.github/commit/bbccdbd2c4c9236ccbac549382554bf10f906774))
* Datadog Code Coverage and Test Optimization ([f0d8385](https://github.com/Supplement-Bacon/.github/commit/f0d83855048443f42757e3786aab1916f057812c))
* **phpunit:** upload JUnit results to Datadog Test Optimization ([d6cad2d](https://github.com/Supplement-Bacon/.github/commit/d6cad2d6041d42940dd257ff84f465367cd8cd91))

## [4.1.0](https://github.com/Supplement-Bacon/.github/compare/v4.0.0...v4.1.0) (2026-11-12)


### Features

* **clever:** add a Clever Cloud deploy workflow ([b4e5b27](https://github.com/Supplement-Bacon/.github/commit/b4e5b275116ade86f7ee3fa47ceea2425493d925))
* **clever:** workflow de déploiement Clever Cloud ([05a5c27](https://github.com/Supplement-Bacon/.github/commit/05a5c2721506212e85c9343d2534c0d053021302))

## [4.0.0](https://github.com/Supplement-Bacon/.github/compare/v3.0.2...v4.0.0) (2026-10-31)


### ⚠ BREAKING CHANGES

* **phpunit:** apps on this major run their tests in parallel as their test-args always requested. Move a repository from @v3 to @v4 only once its suite passes with `php artisan test --parallel`.

### Performance

* **phpunit:** keep --parallel for apps when running with coverage ([2ccae7b](https://github.com/Supplement-Bacon/.github/commit/2ccae7bd796101fb44afdd34c1a6863feb13cadd))

## [3.0.2](https://github.com/Supplement-Bacon/.github/compare/v3.0.1...v3.0.2) (2026-09-09)


### Bug fixes

* **ci:** pin the composite action to v3 in pint and model-coverage ([8667a02](https://github.com/Supplement-Bacon/.github/commit/8667a02943f76c75dff49654e4b2cf545f2ca8a7))


### Documentation

* document versioning, the release flow and how to contribute ([9f58ddf](https://github.com/Supplement-Bacon/.github/commit/9f58ddf4810f5a74431c7db0d4815028c5917168))
* versionnement, flux de release et contribution + correctif du pin de l'action composite ([6dec6dc](https://github.com/Supplement-Bacon/.github/commit/6dec6dc40a9352864a694822412655a851b0ef4c))

## [3.0.1](https://github.com/Supplement-Bacon/.github/compare/v3.0.0...v3.0.1) (2026-09-09)


### Bug fixes

* **ci:** quote shell expansions flagged by shellcheck ([81da00a](https://github.com/Supplement-Bacon/.github/commit/81da00a28def35726c6a6984b5ea55ff35564b57))


### CI

* add self CI and release-please versioning ([95567c1](https://github.com/Supplement-Bacon/.github/commit/95567c1ef62785bea4a0024ca30eeac501da8d5a))
* CI du dépôt lui-même et versions réelles via release-please ([cce1e1d](https://github.com/Supplement-Bacon/.github/commit/cce1e1d636ceffa2fc9a60b7cea9de7882572ac9))
* **release:** move the major pointer automatically with a release token ([23cd4ef](https://github.com/Supplement-Bacon/.github/commit/23cd4ef192e05551ab2dd7686eaf1517e8674201))
