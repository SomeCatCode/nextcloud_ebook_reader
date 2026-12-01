<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 Felix Kurth
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Unit tests run without a Nextcloud server and without doctrine/dbal. nextcloud/ocp references a few
 * classes that are not part of the ocp package: the server-private interface OC\Hooks\Emitter (extended by
 * IRootFolder) and the doctrine constants used by IQueryBuilder. Declare minimal equivalents so that these
 * interfaces can be mocked.
 */

namespace OC\Hooks {
	if (!interface_exists(Emitter::class, false)) {
		interface Emitter {
			public function listen($scope, $method, callable $callback);

			public function removeListener($scope = null, $method = null, ?callable $callback = null);
		}
	}
}

namespace {
	// one place for the Doctrine constants that nextcloud/ocp's IQueryBuilder reads
	require_once __DIR__ . '/DoctrineStubs.php';
}
