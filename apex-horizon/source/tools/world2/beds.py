"""The pile of rock beds under each circuit (relief.Beds): the same table shapes the mesh and colours it in the shader."""
from relief import Beds
_tan = dict(m=[(1.05, 1.02, .98), (.96, .94, .92), (1.12, 1.11, 1.08)], l=[(1.14, 1.12, 1.08), (.88, .84, .80), (1.0, .97, .94)], s=[(.78, .72, .66), (.70, .66, .62)])
_white = dict(m=[(1.04, 1.03, 1.02), (.97, .96, .94), (1.08, 1.08, 1.08)], l=[(1.06, 1.04, 1.0), (.90, .86, .80), (.98, .95, .90)], s=[(.82, .74, .64), (.86, .80, .72)])
ALL = {'canyon': Beds(12), 'city': Beds(5, massive=(5, 11), ledgy=(4, 8), shale=(.5, 1.2), col=_tan, out=(.55, .8)), 'coast': Beds(9, massive=(11, 24), ledgy=(3, 6), shale=(.4, .9), col=_white, out=(.5, .8)), 'alpine': Beds(3, massive=(20, 40), ledgy=(2, 4), shale=(.3, .6), col=_white, out=(.3, .4)), 'forest': Beds(4, massive=(20, 40), ledgy=(2, 4), shale=(.3, .6), col=_white, out=(.3, .4))}
