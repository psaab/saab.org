#!/usr/bin/perl
# Offline harness for the saab.org batch-engine templates (calculus/hsm/actuarial).
# Read-only w.r.t. the repo: chdir's into a temp dir, loads the library and
# templates by absolute path, stubs CGI and system().
#
# usage: perl harness.pl [--json] [--seeds N] dir:from-to [dir:from-to ...]
#   Run from the repo root; used by scripts/import-banks.py.
#   dir is relative to the saab/ root, e.g. actuarial/examp:1-5 calculus/calc1/part3:5
no strict; no warnings;
use JSON::PP ();

use FindBin; use File::Temp qw(tempdir);
our $ROOT = "$FindBin::Bin/../../saab";
our $SCRATCH = tempdir(CLEANUP => 1);   # any stray relative write lands here, then is deleted
our @SYSTEM_CALLS;

BEGIN {
    # 1. CGI.pm is not installed on system perl 5.40 (removed from core in 5.22).
    $INC{'CGI.pm'} = 'stub';
    $INC{'CGI/Carp.pm'} = 'stub';
    # 2. Never let a template shell out (MakeImage -> /usr/local/bin/math).
    *CORE::GLOBAL::system = sub { push @main::SYSTEM_CALLS, "@_"; return 0 };
}
package CGI; sub new { bless {}, shift } sub param { return } package main;
sub param { return wantarray ? () : undef }
sub header { '' } sub start_html { '' } sub end_html { '' } sub hr { '<hr/>' }
sub remote_host { '127.0.0.1' } sub remote_addr { '127.0.0.1' }

chdir $SCRATCH or die "chdir $SCRATCH: $!";

# 3. Switch.pm (source filter) is not installed either; translate the few
#    `switch(EXPR){ case N {...} else {...} }` blocks into plain ifs.
sub unswitch {
    my ($src) = @_;
    my $n = 0;
    $src =~ s/^\s*use\s+Switch\s*;//mg;
    my @out;
    for my $line (split /\n/, $src, -1) {
        if ($line =~ s/\bswitch\s*\(([^)]*)\)\s*\{/do{ $n++; "{ my \$__sw$n = $1; if (0) {} "}/e) {}
        # 'case N {' -> 'if ($__swK == N) {'  (bodies are mutually exclusive)
        elsif ($n) {
            # Switch.pm forms seen: `case 1 {`, `case ([1..89])` (brace on next line)
            $line =~ s/^(\s*)case\s*\(\[\s*(-?\d+)\s*\.\.\s*(-?\d+)\s*\]\)/$1if (\$__sw$n >= $2 && \$__sw$n <= $3)/
              or $line =~ s/^(\s*)case\s+([-\w."']+)\s*\{/$1if (\$__sw$n == $2) {/;
        }
        push @out, $line;
    }
    return (join("\n", @out), $n);
}

sub load_perl {
    my ($file) = @_;
    open my $fh, '<', $file or die "open $file: $!";
    local $/; my $src = <$fh>; close $fh;
    my ($t, $n) = unswitch($src);
    my $code = "package main; no strict; no warnings;\n#line 1 \"$file\"\n$t\n;1;";
    my $r = eval $code;
    return ($r, $@, $n);
}

# ---- load the shared library exactly as calculus.cgi/hsm.cgi/actuarial.cgi do
{
    my ($ok, $err) = load_perl("$ROOT/ad.pl");      # opens /home/staff/... (fails silently)
    die "ad.pl: $err" if $err;
    ($ok, $err) = load_perl("$ROOT/admollc.pl");
    die "admollc.pl: $err" if $err;
    ($ok, $err, my $sw) = load_perl("$ROOT/mylibmath2300Jax.cgi");
    die "library: $err" if $err;
    # --lib FILE (relative to saab/): extra helper library, e.g. forab/mylibforab.cgi
    for my $i (0..$#ARGV) { next unless $ARGV[$i] eq '--lib';
        ($ok, $err) = load_perl("$ROOT/$ARGV[$i+1]"); die "$ARGV[$i+1]: $err" if $err; }
    print STDERR "library loaded (switch blocks rewritten: $sw)\n";
}

# ---- engine globals (calculus.cgi lines 47-63, DefineGlobalVariables, DisplayTheTest)
$www = 'http://saab.org/';
$IP = '127.0.0.1'; $PID = 12345;
NewVariables();
$DisplayABCDE = 1;
$TurnHelpOn = 1; $gridin = 0; $old_gridin = 0; $mmaOn = 1;
$tex_togif_dir = $SCRATCH;   # in case anything reaches MakeImage()
$ECF = "Express your answer as a common fraction";
$EDEC = "Express your answer as a decimal";
$AnotherWay = " <br /><font color='blue'> Another  way of doing this problem:\n<br /></font>";

# ---- capture FinishProblem's input/outputs
our %CAP;
{
    no warnings 'redefine';
    my $orig = \&FinishProblem;
    *FinishProblem = sub {
        $CAP{called}++;
        $CAP{prob} = $_[0];
        @CAP{qw(saa sbb scc sdd see SAA)} = ($saa, $sbb, $scc, $sdd, $see, $SAA);
        $CAP{gridin} = $gridin; $CAP{DisplayABCDE} = $DisplayABCDE; $CAP{MMMM} = $MMMM;
        my @r = $orig->(@_);
        $CAP{correct} = $right_ans[$prn];
        $CAP{choices} = [@sabcde];
        $CAP{solution} = $solution_to_save;
        return @r;
    };
}

our $NORESET = grep { $_ eq "--noreset" } @ARGV;
my $json = grep { $_ eq '--json' } @ARGV;
my $seeds = 1;
for my $i (0..$#ARGV) { $seeds = $ARGV[$i+1] if $ARGV[$i] eq '--seeds' }
my @specs = grep { /:/ && !/\.cgi$/ } @ARGV;
my $JS = JSON::PP->new->canonical->utf8(0);

for my $spec (@specs) {
    my ($dir, $range) = split /:/, $spec;
    my ($from, $to) = $range =~ /-/ ? split(/-/, $range) : ($range, $range);
    $problemsdirectory = $dir;
    $GIF_DIR = $dir =~ m{^actuarial} ? "actuarialgif" : $dir =~ m{^calculus} ? "calculusgif" : $dir =~ m{^forab} ? "forabgif" : "mugif";
    for my $num ($from..$to) {
        for my $seed (1..$seeds) {
            my $file = "$ROOT/$dir/p$num.cgi";
            %CAP = (); @SYSTEM_CALLS = ();
            # per-problem reset (the real engine does NOT do this; see report)
            unless ($NORESET) {
            ($saa,$sbb,$scc,$sdd,$see,$SAA) = ('') x 6;
            ($solution_to_save,$str_ml,$str_help,$prob,$image) = ('') x 5;
            @sabcde = ();
            $DisplayABCDE = 1; $gridin = 0; $mmaOn = 1; $MMMM = undef;
            }
            $prn = 1; $NP = 1; $PROBLEM_NUMBER = $num;
            srand($seed * 7919 + $num);
            my @warn;
            local $SIG{__WARN__} = sub { push @warn, $_[0] };
            my $t0 = time;
            my ($ok, $err) = eval {
                local $SIG{ALRM} = sub { die "TIMEOUT\n" };
                alarm 10;
                my @r = load_perl($file);
                alarm 0;
                @r;
            };
            $err ||= $@;
            my $rec = {
                file => "$dir/p$num.cgi", seed => $seed,
                ok => ($err ? 0 : 1), error => ($err ? "$err" : undef),
                finish_called => $CAP{called} || 0,
                prompt => $CAP{prob}, correct_letter => $CAP{correct},
                correct_value => $CAP{saa}, gridin => $CAP{gridin},
                DisplayABCDE => $CAP{DisplayABCDE},
                choices => $CAP{choices}, solution => $CAP{solution},
                system_calls => [@SYSTEM_CALLS],
            };
            if ($json) { print $JS->encode($rec), "\n"; next }
            print "=" x 78, "\n$rec->{file} seed=$seed ok=$rec->{ok} FinishProblem=$rec->{finish_called}\n";
            print "ERROR: $err\n" if $err;
            print "PROMPT: $rec->{prompt}\n";
            my @L = qw(a b c d e);
            print "CHOICES:\n";
            for my $i (0..4) { my $c = $rec->{choices}[$i] // ''; $c =~ s/\s+/ /g;
                printf "  %s%s %s\n", $L[$i], ($rec->{correct_letter} eq $L[$i] ? '*' : '.'), $c }
            print "CORRECT: $rec->{correct_letter}  (saa=$rec->{correct_value}) gridin=$rec->{gridin} DisplayABCDE=$rec->{DisplayABCDE}\n";
            (my $s = $rec->{solution} // '') =~ s/&#32/\n/g;
            print "SOLUTION: $s\n";
            print "SYSTEM: @SYSTEM_CALLS\n" if @SYSTEM_CALLS;
        }
    }
}
