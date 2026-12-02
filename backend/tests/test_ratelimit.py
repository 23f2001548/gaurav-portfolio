from ratelimit import RateLimiter


def test_allows_up_to_limit_then_blocks():
    t = [0.0]
    rl = RateLimiter(20, 60.0, clock=lambda: t[0])
    assert all(rl.allow("1.2.3.4") for _ in range(20))
    assert rl.allow("1.2.3.4") is False


def test_window_expiry_frees_capacity():
    t = [0.0]
    rl = RateLimiter(20, 60.0, clock=lambda: t[0])
    for _ in range(20):
        rl.allow("1.2.3.4")
    assert rl.allow("1.2.3.4") is False
    t[0] = 61.0
    assert rl.allow("1.2.3.4") is True


def test_keys_are_isolated():
    t = [0.0]
    rl = RateLimiter(1, 60.0, clock=lambda: t[0])
    assert rl.allow("a") is True
    assert rl.allow("b") is True
    assert rl.allow("a") is False


def test_idle_keys_are_eventually_dropped():
    t = [0.0]
    rl = RateLimiter(5, 60.0, clock=lambda: t[0])
    for i in range(100):
        rl.allow(f"10.0.0.{i}")
    t[0] = 61.0
    rl.allow("fresh")
    assert list(rl._hits) == ["fresh"]


def test_sweep_keeps_live_keys():
    # If the sweep wrongly dropped live keys, their history would reset and the
    # effective limit would silently exceed the configured one.
    t = [0.0]
    rl = RateLimiter(1, 60.0, clock=lambda: t[0])
    rl.allow("old")        # t=0, will expire
    t[0] = 30.0
    rl.allow("live")       # t=30, still inside the window at t=61
    t[0] = 61.0
    rl.allow("trigger")    # sweep runs here (61 - 0 >= 60)
    assert "old" not in rl._hits
    assert "live" in rl._hits
    assert rl.allow("live") is False


def test_hit_exactly_one_window_old_is_expired():
    t = [0.0]
    rl = RateLimiter(1, 60.0, clock=lambda: t[0])
    assert rl.allow("k") is True
    t[0] = 59.999
    assert rl.allow("k") is False
    t[0] = 60.0            # exactly one window later: the old hit has aged out
    assert rl.allow("k") is True
